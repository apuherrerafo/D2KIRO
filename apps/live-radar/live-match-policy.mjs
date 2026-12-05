// Policy for followed leagues. Pure: no network, no clock, no disk. Rules and evidence: README, "Partidos en curso".
// A series is only "reported": Valve's tournament page has it open AND Valve's live list corroborates it.
// A map is "reported" only while its spectator clock advances and no result is known for it.
// Nothing here says what any stream shows.

export const MAX_AGE = 90_000;
const MIN_GAP = 10_000;
export const MAX_GAP = 75_000;
const MAX_SERIES_AGE = 8 * 3600_000;
const CLOCK_SKEW = 5 * 60_000;
const MAX_NODES = 5000;
const MAX_ROWS = 200;
const ID = /^[1-9]\d{0,19}$/;

const id = value => {
  const text = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof text === 'string' && ID.test(text) ? text : null;
};
const label = value => typeof value === 'string' && value.trim() && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value) ? value.trim() : null;
const count = value => Number.isInteger(value) && value >= 0 && value <= 4 ? value : null;
const samePair = (a, b) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

// Valve GetLeagueData -> only the fields the policy needs. Throws on a shape it does not understand.
export function readTree(body) {
  const name = label(body?.info?.name);
  if (!name || !Array.isArray(body.node_groups)) throw new Error('invalid_tree');
  const nodes = [];
  let visited = 0;
  const walk = (group, depth) => {
    if (depth > 8 || ++visited > 500) throw new Error('invalid_tree');
    for (const node of group?.nodes ?? []) {
      if (nodes.length >= MAX_NODES) throw new Error('invalid_tree');
      if (typeof node?.has_started !== 'boolean' || typeof node.is_completed !== 'boolean') throw new Error('invalid_tree');
      if (!node.has_started) continue;
      const seriesId = id(node.series_id);
      if (!seriesId) continue;
      const matches = Array.isArray(node.matches) ? node.matches : [];
      nodes.push({
        seriesId,
        completed: node.is_completed,
        startedAt: Number.isFinite(node.actual_time) ? node.actual_time * 1000 : 0,
        teamIds: [id(node.team_id_1), id(node.team_id_2)],
        wins: [count(node.team_1_wins), count(node.team_2_wins)],
        finished: matches.filter(m => id(m?.winning_team_id)).map(m => id(m.match_id)).filter(Boolean),
      });
    }
    for (const child of group?.node_groups ?? []) walk(child, depth + 1);
  };
  for (const group of body.node_groups) walk(group, 0);
  return { name, nodes };
}

// Valve GetLiveGames -> rows without players, servers or spectators. One bad row rejects the whole sample.
export function readLive(body, leagueId) {
  const games = body?.games;
  if (!Array.isArray(games) || games.length > MAX_ROWS) throw new Error('invalid_live');
  const rows = new Map();
  for (const game of games) {
    if (!game || typeof game !== 'object') throw new Error('invalid_live');
    if (game.league_id !== undefined && String(game.league_id) !== String(leagueId)) continue;
    const matchId = id(game.match_id);
    if (!matchId || rows.has(matchId)) throw new Error('invalid_live');
    rows.set(matchId, {
      matchId,
      seriesId: id(game.series_id),
      teamIds: [id(game.radiant_team_id), id(game.dire_team_id)],
      names: [label(game.radiant_name), label(game.dire_name)],
      clock: Number.isFinite(game.time) ? game.time : null,
    });
  }
  return [...rows.values()];
}

// OpenDota league history: used only to veto. Returns finished maps as [matchId, seriesId].
export function readHistory(body) {
  if (!Array.isArray(body) || body.length > 10_000) throw new Error('invalid_history');
  return body.filter(m => typeof m?.radiant_win === 'boolean' && m.duration > 0 && id(m.match_id))
    .map(m => [id(m.match_id), id(m.series_id)]);
}

const fresh = (sample, now) => Boolean(sample) && Number.isFinite(sample.at) && sample.at <= now && now - sample.at < MAX_AGE;

function mapStatus(node, rows, previous, gap, history) {
  const finished = new Set(node.finished);
  for (const [matchId, seriesId] of history) if (seriesId === node.seriesId) finished.add(matchId);
  const unknown = { status: 'unknown', matchId: null };
  // A win has been counted for a map nobody has identified yet: any listed map could be that one.
  if (node.wins[0] + node.wins[1] > finished.size) return unknown;
  if (!previous || gap < MIN_GAP || gap > MAX_GAP) return unknown;
  const advancing = rows.filter(row => {
    if (finished.has(row.matchId) || row.clock === null) return false;
    const before = previous.find(old => old.matchId === row.matchId);
    if (!before || before.clock === null) return false;
    const advance = row.clock - before.clock;
    return advance > 0 && advance <= gap / 1000 + 60;
  });
  return advancing.length === 1 ? { status: 'reported', matchId: advancing[0].matchId } : unknown;
}

// tree = {at, name, nodes}; live/previous = {at, rows}; history = Map-like list of [matchId, seriesId].
export function projectLeague({ leagueId, tree, live, previous, history = [], now }) {
  const base = { leagueId: String(leagueId), tournament: null, state: 'unknown', series: [], observedAt: null };
  if (!fresh(tree, now) || !fresh(live, now)) return base;
  const observedAt = Math.min(tree.at, live.at);
  const gap = previous ? live.at - previous.at : 0;
  const open = tree.nodes.filter(node => !node.completed);
  const series = [];
  let doubt = false;
  for (const node of open) {
    const age = now - node.startedAt;
    const valid = node.startedAt > 0 && age < MAX_SERIES_AGE && age > -CLOCK_SKEW
      && node.teamIds[0] && node.teamIds[1] && node.wins[0] !== null && node.wins[1] !== null
      && tree.nodes.filter(other => other.seriesId === node.seriesId).length === 1;
    const rows = live.rows.filter(row => row.seriesId === node.seriesId && samePair(row.teamIds, node.teamIds));
    const names = node.teamIds.map(teamId => {
      for (const row of rows) { const side = row.teamIds.indexOf(teamId); if (side >= 0 && row.names[side]) return row.names[side]; }
      return null;
    });
    if (!valid || rows.length === 0 || !names[0] || !names[1]) { doubt = true; continue; }
    series.push({
      seriesId: node.seriesId,
      teams: names,
      score: [...node.wins],
      startedAt: new Date(node.startedAt).toISOString(),
      map: mapStatus(node, rows, previous?.rows, gap, history),
      broadcast: 'unverified',
    });
  }
  // A listed series the tournament page does not know at all contradicts an empty answer.
  const known = new Set(tree.nodes.map(node => node.seriesId));
  if (live.rows.some(row => !row.seriesId || !known.has(row.seriesId))) doubt = true;
  series.sort((a, b) => a.seriesId.localeCompare(b.seriesId));
  return { ...base, tournament: tree.name, state: series.length ? 'reported' : doubt ? 'unknown' : 'none', series, observedAt };
}

export function aggregate(leagues, now) {
  const reported = leagues.filter(league => league.state === 'reported');
  const state = reported.length ? 'reported' : leagues.length && leagues.every(l => l.state === 'none') ? 'none' : 'unknown';
  const used = state === 'reported' ? reported : state === 'none' ? leagues : [];
  const observedAt = used.length ? Math.min(...used.map(league => league.observedAt)) : null;
  return {
    schema: 'live-matches/v1',
    state,
    partial: leagues.some(league => league.state === 'unknown'),
    observedAt: observedAt === null ? null : new Date(observedAt).toISOString(),
    expiresAt: observedAt === null || observedAt > now ? null : new Date(observedAt + MAX_AGE).toISOString(),
    tournaments: used.map(league => league.tournament),
    series: used.flatMap(league => league.series.map(s => ({ ...s, leagueId: league.leagueId, tournament: league.tournament }))),
  };
}
