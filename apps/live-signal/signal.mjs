// Public, aggregate-only signal. Raw Steam records are never returned or persisted.
export const POLL_MS = 30_000;
export const MAX_GAP_MS = 60_000;
export const TTL_MS = 90_000;
const MAX_GAMES = 10_000;

export function readObservations(payload) {
  const games = payload?.result?.games;
  if (!Array.isArray(games) || games.length > MAX_GAMES) throw new Error('invalid_response');
  const observations = new Map();
  for (const game of games) {
    if (!game || typeof game !== 'object' || Array.isArray(game)) continue;
    const id = game.match_id;
    const league = game.league_id;
    const clock = game.scoreboard?.duration;
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(league) || league <= 0 || typeof clock !== 'number' || !Number.isFinite(clock) || clock < 0) continue;
    const k = String(id);
    if (observations.has(k)) { observations.set(k, null); continue; }
    observations.set(k, clock);
  }
  for (const [id, clock] of observations) if (clock === null) observations.delete(id);
  return observations;
}

export function createSignal() {
  let previous = null;
  let status = { schema: 'live-signal/v1', state: 'unknown', observedAt: null, expiresAt: null };
  function fail() { previous = null; status = { schema: 'live-signal/v1', state: 'unknown', observedAt: null, expiresAt: null }; }
  function ingest(payload, now) {
    let current;
    try { current = readObservations(payload); } catch { fail(); return; }
    if (!Number.isSafeInteger(now) || now < 0) { fail(); return; }
    const gap = previous ? now - previous.at : 0;
    const comparable = previous && gap >= 15_000 && gap <= MAX_GAP_MS;
    let live = false;
    if (comparable) for (const [id, clock] of current) {
      const old = previous.clocks.get(id);
      if (old !== undefined && clock > 0 && clock > old && clock - old <= gap / 1000 + 60) { live = true; break; }
    }
    previous = { at: now, clocks: current };
    const state = !comparable ? 'unknown' : live ? 'live_reported' : 'none';
    status = { schema: 'live-signal/v1', state, observedAt: new Date(now).toISOString(), expiresAt: new Date(now + TTL_MS).toISOString() };
  }
  function read(now) {
    if (status.state !== 'unknown' && (!Number.isFinite(now) || now >= Date.parse(status.expiresAt) || now < Date.parse(status.observedAt))) return { schema: 'live-signal/v1', state: 'unknown', observedAt: null, expiresAt: null };
    return status;
  }
  return { ingest, fail, read };
}
