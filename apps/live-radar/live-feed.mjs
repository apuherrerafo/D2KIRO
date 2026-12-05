// Polls the followed leagues. Independent from page visits. Keeps no raw responses and no player data.
import { aggregate, MAX_GAP, projectLeague, readHistory, readLive, readTree } from './live-match-policy.mjs';

export const LIVE_POLL_MS = 30_000;
const HISTORY_EVERY_MS = 60_000;
const VALVE = 'https://www.dota2.com/webapi/IDOTA2League';

export function parseLeagueIds(text = '20635') {
  const ids = [...new Set(String(text).split(',').map(v => v.trim()).filter(Boolean))];
  if (ids.length < 1 || ids.length > 5 || ids.some(v => !/^[1-9]\d{0,8}$/.test(v))) throw new Error('Invalid LIVE_LEAGUE_IDS');
  return ids;
}

async function fetchJson(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12_000), headers: { accept: 'application/json' } });
  if (!response.ok || !response.body) throw new Error('upstream_error');
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 5 * 1024 * 1024) { await reader.cancel(); throw new Error('too_large'); }
    chunks.push(value);
  }
  return JSON.parse(await new Blob(chunks).text());
}

export function createLiveFeed({ leagueIds, fetcher = fetchJson, clock = Date.now }) {
  const leagues = new Map(leagueIds.map(id => [id, { tree: null, live: null, samples: [], finished: new Map(), historyAt: -Infinity }]));

  async function refreshLeague(leagueId, memory) {
    // A sample is dated when it was requested, so a slow answer never looks newer than it is.
    const treeAt = clock();
    const tree = fetcher(`${VALVE}/GetLeagueData/v001/?league_id=${leagueId}`)
      .then(body => { memory.tree = { at: treeAt, ...readTree(body) }; })
      .catch(() => { memory.tree = null; });
    const liveAt = clock();
    const live = fetcher(`${VALVE}/GetLiveGames/v001/?league_id=${leagueId}`)
      .then(body => {
        const next = { at: liveAt, rows: readLive(body, leagueId) };
        // Valve sometimes repeats a clock for one sample: compare against the oldest sample still in range.
        memory.samples = [...memory.samples.filter(s => next.at - s.at <= MAX_GAP), next];
        memory.live = next;
      })
      .catch(() => { memory.live = null; memory.samples = []; });
    const work = [tree, live];
    if (treeAt - memory.historyAt >= HISTORY_EVERY_MS) {
      memory.historyAt = treeAt;
      // Optional veto. A finished map stays finished, so a later failure forgets nothing.
      work.push(fetcher(`https://api.opendota.com/api/leagues/${leagueId}/matches`)
        .then(body => { for (const [matchId, seriesId] of readHistory(body)) memory.finished.set(matchId, seriesId); })
        .catch(() => {}));
    }
    await Promise.all(work);
  }

  return {
    async refresh() { await Promise.all([...leagues].map(([id, memory]) => refreshLeague(id, memory))); },
    project() {
      const now = clock();
      return aggregate([...leagues].map(([leagueId, m]) =>
        projectLeague({ leagueId, tree: m.tree, live: m.live, previous: m.samples.length > 1 ? m.samples[0] : null, history: [...m.finished], now })), now);
    },
  };
}
