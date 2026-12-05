// Local-only league classification. No match or broadcast association is inferred.
export const VALVE_URL = 'https://www.dota2.com/webapi/IDOTA2League/GetLeagueInfoList/v001';
export const OPENDOTA_URL = 'https://api.opendota.com/api/leagues';
const MIN_ENTRIES = 500;
const TTL = { valve: 2 * 60 * 60_000, opendota: 24 * 60 * 60_000 };
const INTERVAL = { valve: 15 * 60_000, opendota: 6 * 60 * 60_000 };
const FLOOR = { valve: 5 * 60_000, opendota: 60 * 60_000 };
const validId = id => Number.isSafeInteger(id) && id > 0;

export function parseCatalog(kind, payload, previousSize = 0, minEntries = MIN_ENTRIES) {
  const rows = kind === 'valve' ? payload?.infos : payload;
  if (!Array.isArray(rows)) throw new Error('invalid_catalog');
  const idField = kind === 'valve' ? 'league_id' : 'leagueid';
  const duplicates = new Set(); const seen = new Set();
  for (const row of rows) {
    const id = row?.[idField];
    if (validId(id)) { if (seen.has(id)) duplicates.add(id); else seen.add(id); }
  }
  const catalog = new Map();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const id = row[idField];
    if (!validId(id) || duplicates.has(id)) continue;
    if (kind === 'valve') {
      if (!Number.isSafeInteger(row.tier) || row.tier < 0) continue;
      catalog.set(id, { tier: row.tier });
    } else {
      const tier = ['professional', 'premium', 'amateur', 'excluded'].includes(row.tier) ? row.tier : undefined;
      catalog.set(id, { tier });
    }
  }
  if (catalog.size < minEntries || rows.length - catalog.size > rows.length * .05 || (previousSize > 0 && catalog.size < previousSize * .5)) throw new Error('invalid_catalog');
  return catalog;
}

export function classifyLeague(id, valve, opendota) {
  const od = opendota?.get(id);
  if (valve !== null) {
    const item = valve.get(id);
    if (!item) return { classification: 'pending', basis: 'unknown_league' };
    if (item.tier < 1) return { classification: 'pending', basis: 'unclassified_tier' };
    const professional = item.tier >= 2;
    if ((professional && ['amateur', 'excluded'].includes(od?.tier)) || (!professional && ['professional', 'premium'].includes(od?.tier))) return { classification: 'pending', basis: 'discrepancy' };
    return { classification: professional ? 'professional' : 'amateur', basis: 'valve_tier' };
  }
  if (opendota === null) return { classification: 'pending', basis: 'no_catalog' };
  if (!od?.tier) return { classification: 'pending', basis: 'unknown_league' };
  return { classification: ['professional', 'premium'].includes(od.tier) ? 'professional' : 'amateur', basis: 'opendota_fallback' };
}

export function createRadar({ fetchCatalog, now = Date.now, minEntries = MIN_ENTRIES }) {
  const sources = Object.fromEntries(['valve', 'opendota'].map(k => [k, { catalog: null, at: null, due: 0, failures: 0, lastFailure: null }]));
  let pending;
  const usable = (kind, time) => { const s = sources[kind]; return s.catalog && time >= s.at && time - s.at < TTL[kind] ? s.catalog : null; };
  async function refreshOne(kind) {
    const state = sources[kind];
    if (now() < state.due) return;
    try {
      const body = await fetchCatalog(kind);
      state.catalog = parseCatalog(kind, body, state.catalog?.size ?? 0, minEntries);
      state.at = now(); state.due = state.at + INTERVAL[kind]; state.failures = 0; state.lastFailure = null;
    } catch (error) {
      state.failures += 1;
      state.lastFailure = error?.message === 'invalid_catalog' ? 'invalid_catalog' : error?.message === 'http_status' ? 'http_status' : error?.message === 'too_large' ? 'too_large' : error?.name === 'TimeoutError' ? 'timeout' : 'network_or_invalid_json';
      state.due = now() + Math.min(FLOOR[kind] * 2 ** Math.min(state.failures, 8), 60 * 60_000);
    }
  }
  async function refresh() { pending ??= Promise.all(['valve', 'opendota'].map(refreshOne)).finally(() => { pending = undefined; }); await pending; }
  function project() {
    const time = now(), valve = usable('valve', time), opendota = usable('opendota', time);
    const ids = new Set([...(valve?.keys() ?? []), ...(opendota?.keys() ?? [])]);
    const counts = { professional: 0, amateur: 0, pending: 0 };
    for (const id of ids) counts[classifyLeague(id, valve, opendota).classification]++;
    return { schema: 'live-radar/v1', observedAt: new Date(time).toISOString(), sources: Object.fromEntries(['valve', 'opendota'].map(kind => [kind, { usable: usable(kind, time) !== null, acquiredAt: sources[kind].at === null ? null : new Date(sources[kind].at).toISOString(), lastFailure: sources[kind].lastFailure, nextAttemptAt: sources[kind].due ? new Date(sources[kind].due).toISOString() : null }])), counts, matches: 'unavailable', broadcasts: 'unavailable' };
  }
  function leagues() {
    const time = now(), valve = usable('valve', time), opendota = usable('opendota', time);
    const ids = new Set([...(valve?.keys() ?? []), ...(opendota?.keys() ?? [])]);
    return { ...project(), leagues: [...ids].map(id => ({ leagueId: id, ...classifyLeague(id, valve, opendota) })) };
  }
  return { refresh, project, leagues };
}
