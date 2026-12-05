import { checkProviderIntegrity } from './provider-integrity.mjs';
// Local research mapping, reviewed on 2026-12-04 against Liquipedia, CyberScore and OpenDota.
// It is not a provider-issued identity link and does not certify an active broadcast.
const REVIEWED = [
  { league: 4125, series: 11243, leagueId: 20635, name: 'DreamLeague Season 30', validUntil: Date.parse('2026-12-14T00:00:00Z') },
  // Calendar-only review: edition corroborated against organizer, Liquipedia and CyberScore;
  // a sample of Decider fixtures also matches CyberScore. No automatic cross-provider verification.
  // No Steam league association is known. Never use this entry as live-match or stream evidence.
  { league: 5576, series: 11241, stage: 22542, leagueId: null, name: 'Esports Pro Circuit Season 4', validUntil: Date.parse('2026-12-13T00:00:00Z') },
];
const TTL = 10 * 60_000;
const HORIZON = 90 * 24 * 60 * 60_000;
const safeName = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value) && !/^(tbd|tba|unknown)$/i.test(value.trim()) ? value.trim() : null;
function safeLogo(team) {
  if (!Number.isSafeInteger(team?.id) || team.id <= 0 || typeof team.image_url !== 'string') return null;
  try {
    const url = new URL(team.image_url);
    if (url.protocol !== 'https:' || url.host !== 'cdn-api.pandascore.co' || url.username || url.password || url.search || url.hash || !new RegExp(`^/images/team/image/${team.id}/[a-zA-Z0-9_.-]+\\.(png|jpe?g|webp)$`, 'i').test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

// A single decision path feeds both the calendar and the local coverage audit.
function evaluateFixture(item, time) {
  const integrity = checkProviderIntegrity(item);
  if (integrity !== 'consistent') return { reason: `provider_${integrity}` };
  const league = safeName(item?.league?.name), series = safeName(item?.serie?.full_name);
  if (!league || !series) return { reason: 'missing_tournament_name' };
  const tier = typeof item?.tournament?.tier === 'string' ? item.tournament.tier.toLowerCase() : '';
  if (!['s','a','b','c','d'].includes(tier)) return { reason: 'unknown_tier' };
  if (!Number.isSafeInteger(item.id) || item.id <= 0) return { reason: 'invalid_match_id' };
  if (item.status !== 'not_started') return { reason: 'not_scheduled' };
  const begin = Date.parse(item?.begin_at);
  if (!Number.isFinite(begin)) return { reason: 'invalid_date' };
  if (begin <= time) return { reason: 'past_start' };
  if (begin > time + HORIZON) return { reason: 'outside_horizon' };
  let teams = Array.isArray(item?.opponents) ? item.opponents.map(o => safeName(o?.opponent?.name)) : [];
  const awaitingTeams = teams.length === 0 && typeof item?.name === 'string' && /\bTBD\s+vs\.?\s+TBD\b/i.test(item.name);
  if (awaitingTeams) teams = ['TBD', 'TBD'];
  if (teams.length !== 2 || teams.some(x => !x)) return { reason: 'unresolved_teams' };
  const logos = awaitingTeams ? [null, null] : item.opponents.map(o => safeLogo(o.opponent));
  const tournament = series.toLowerCase().startsWith(league.toLowerCase()) ? series : `${league} ${series}`;
  return { match: { id: item.id, tournament, leagueId: null, source: 'pandascore', tier, startsAt: new Date(begin).toISOString(), teams, logos } };
}

export function createCalendar({ fetchFixtures, now = Date.now }) {
  let data = null, acquiredAt = null, failure = null, pending;
  async function refresh() {
    pending ??= (async () => {
      try {
        const rows = await fetchFixtures();
        if (!Array.isArray(rows) || rows.length > 500) throw Error('invalid_response');
        const ids = rows.map(row => row?.id).filter(id => Number.isSafeInteger(id) && id > 0);
        if (new Set(ids).size !== ids.length) throw Error('duplicate_match');
        data = rows; acquiredAt = now(); failure = null; return true;
      } catch { data = null; acquiredAt = null; failure = 'source_unavailable'; return false; }
    })().finally(() => { pending = undefined; });
    return await pending;
  }
  function project() {
    const time = now();
    const fresh = data && acquiredAt !== null && time >= acquiredAt && time - acquiredAt < TTL;
    if (!fresh || failure) return { status: 'unavailable', acquiredAt: acquiredAt === null ? null : new Date(acquiredAt).toISOString(), matches: [], broadcasts: 'unavailable' };
    const matches = [];
    for (const item of data) {
      const { match } = evaluateFixture(item, time);
      if (match) matches.push(match);
    }
    matches.sort((a,b) => a.startsAt.localeCompare(b.startsAt) || a.id-b.id);
    return { status: 'available', acquiredAt: new Date(acquiredAt).toISOString(), matches, broadcasts: 'unavailable' };
  }
  function coverage() {
    const time = now();
    if (!data || acquiredAt === null || time < acquiredAt || time - acquiredAt >= TTL || failure) return { status: 'unavailable', acquiredAt: null, received: 0, included: 0, excluded: {} };
    let included = 0; const excluded = {};
    for (const item of data) {
      const result = evaluateFixture(item, time);
      if (result.match) included++;
      else excluded[result.reason] = (excluded[result.reason] ?? 0) + 1;
    }
    return { status: 'available', acquiredAt: new Date(acquiredAt).toISOString(), received: data.length, included, excluded };
  }
  function discovery() {
    const time = now();
    if (!data || acquiredAt === null || time < acquiredAt || time - acquiredAt >= TTL || failure) return {status:'unavailable', acquiredAt:null, events:[]};
    const events = new Map();
    for (const item of data) {
      const leagueId = item?.league?.id, seriesId = item?.serie?.id, stageId = item?.tournament?.id;
      const league = safeName(item?.league?.name), series = safeName(item?.serie?.full_name), stage = safeName(item?.tournament?.name);
      if (![leagueId, seriesId, stageId].every(id => Number.isSafeInteger(id) && id > 0) || !league || !series || !stage) continue;
      const key = `${leagueId}:${seriesId}:${stageId}`;
      const reviewed = REVIEWED.some(m => m.league === leagueId && m.series === seriesId && (m.stage === undefined || m.stage === stageId) && time < m.validUntil);
      const integrity = checkProviderIntegrity(item);
      const value = events.get(key) ?? {leagueId, seriesId, stageId, league, series, stage, fixtures:0, status: reviewed ? 'reviewed' : 'needs_review', providerIntegrity:integrity};
      if (integrity === 'conflict' || (integrity === 'incomplete' && value.providerIntegrity === 'consistent')) value.providerIntegrity = integrity;
      value.fixtures++; events.set(key, value);
    }
    return {status:'available', acquiredAt:new Date(acquiredAt).toISOString(), events:[...events.values()]};
  }
  return { refresh, project, discovery, coverage };
}

async function fetchSnapshot({fetchImpl, key}) {
  if (!key) throw Error('missing_credential');
  const all = [];
  let expectedTotal = null;
  for (let page = 1; page <= 5; page++) {
    const url = new URL('https://api.pandascore.co/dota2/matches/upcoming');
    url.search = new URLSearchParams({ per_page: '100', page: String(page), sort: 'begin_at' });
    const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}`, accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw Error('source_unavailable');
    const remainingHeader = response.headers.get('x-rate-limit-remaining');
    if (remainingHeader !== null && /^\d+$/.test(remainingHeader) && Number(remainingHeader) <= 20) throw Error('quota_low');
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && length > 5_000_000) throw Error('too_large');
    if (!response.body) throw Error('invalid_response');
    const reader = response.body.getReader(), chunks = []; let bytes = 0;
    while (true) {
      const {done,value} = await reader.read(); if (done) break;
      bytes += value.byteLength;
      if (bytes > 5_000_000) { await reader.cancel(); throw Error('too_large'); }
      chunks.push(value);
    }
    const body = new Uint8Array(bytes); let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    const rows = JSON.parse(new TextDecoder().decode(body));
    if (!Array.isArray(rows) || rows.length > 100) throw Error('invalid_response');
    const totalHeader = response.headers.get('x-total');
    if (totalHeader !== null) {
      if (!/^\d+$/.test(totalHeader)) throw Error('invalid_total');
      const total = Number(totalHeader);
      if (!Number.isSafeInteger(total) || total > 500 || (expectedTotal !== null && expectedTotal !== total)) throw Error('inconsistent_total');
      expectedTotal = total;
    } else if (expectedTotal !== null) throw Error('missing_total');
    all.push(...rows);
    if (rows.length < 100 || (expectedTotal !== null && all.length >= expectedTotal)) {
      if (expectedTotal !== null && all.length !== expectedTotal) throw Error('incomplete_snapshot');
      return {rows:all,pages:page};
    }
  }
  throw Error('pagination_limit');
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
export async function fetchUpcoming({ fetchImpl = fetch, key = process.env.PANDASCORE_API_KEY } = {}) {
  const first = await fetchSnapshot({fetchImpl,key});
  if (first.pages === 1) return first.rows;
  const second = await fetchSnapshot({fetchImpl,key});
  const sorted = rows => rows.map(row => JSON.stringify(canonical(row))).sort();
  if (JSON.stringify(sorted(first.rows)) !== JSON.stringify(sorted(second.rows))) throw Error('unstable_snapshot');
  return second.rows;
}
