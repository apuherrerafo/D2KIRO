import { createRadar, VALVE_URL, OPENDOTA_URL } from './radar.mjs';
import { createCalendar, fetchUpcoming } from './calendar.mjs';
import { selectCalendar } from './calendar-fallback.mjs';
import { createTournamentInventory } from './tournament-inventory.mjs';
import { createInventoryStore } from './inventory-store.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { settleCycle } from './cycle.mjs';
import { createLiveFeed, parseLeagueIds, LIVE_POLL_MS } from './live-feed.mjs';
import { createTwitchTournamentSource } from './twitch-tournament-source.mjs';

const port = Number(process.env.LIVE_RADAR_PORT || 3221);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('Invalid LIVE_RADAR_PORT');
async function fetchCatalog(kind) {
  const max = kind === 'valve' ? 16 * 1024 * 1024 : 8 * 1024 * 1024;
  const response = await fetch(kind === 'valve' ? VALVE_URL : OPENDOTA_URL, { redirect: 'error', signal: AbortSignal.timeout(30_000), headers: { accept: 'application/json', 'user-agent': 'ggcopilot-local-radar/0.1 (league catalogue)' } });
  if (!response.ok || !response.body) throw new Error('http_status');
  const reader = response.body.getReader(); const chunks = []; let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) { await reader.cancel(); throw new Error('too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
const radar = createRadar({ fetchCatalog });
const calendar = createCalendar({ fetchFixtures: fetchUpcoming });
const storageDir = process.env.LIVE_RADAR_DATA_DIR ? resolve(process.env.LIVE_RADAR_DATA_DIR) : fileURLToPath(new URL('../../tmp/', import.meta.url));
mkdirSync(storageDir, {recursive:true});
const inventoryStore = createInventoryStore(join(storageDir, 'live-radar-inventory.sqlite'));
const inventory = createTournamentInventory({store: inventoryStore});
let stopped = false; let timer; let liveTimer;
const liveFeed = createLiveFeed({ leagueIds: parseLeagueIds(process.env.LIVE_LEAGUE_IDS) });
// Local experiment: the explicit event roster is not a per-match assignment.
const twitch = createTwitchTournamentSource({ channels: ['esl_dota2', 'esl_dota2ember', 'esl_dota2storm', 'esl_dota2earth'], clientId: process.env.TWITCH_CLIENT_ID, clientSecret: process.env.TWITCH_CLIENT_SECRET });
// Own loop: a slow calendar or league catalogue must never make live data stale.
async function liveCycle() {
  try { await liveFeed.refresh(); } catch { console.error('Live feed cycle failed; retrying.'); }
  if (!stopped) liveTimer = setTimeout(liveCycle, LIVE_POLL_MS);
}
let calendarDue = 0, calendarFailures = 0;
async function cycle() {
  const work = [() => radar.refresh()];
  if (Date.now() >= calendarDue) {
    work.push(() => calendar.refresh().then(ok => {
      inventory.observe(calendar.discovery());
      calendarFailures = ok ? 0 : calendarFailures + 1;
      calendarDue = Date.now() + (ok ? 60_000 : Math.min(60_000 * 2 ** Math.min(calendarFailures, 4), 16 * 60_000));
    }));
  }
  const results = await settleCycle(work);
  if (results.some(ok => !ok)) console.error('Local radar cycle: a source failed unexpectedly; retrying on the next cycle.');
  if (!stopped) timer = setTimeout(cycle, 60_000);
}
const server = Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
  const path = new URL(request.url).pathname;
  if (request.method === 'GET' && path === '/twitch-profiles') return Response.json(await twitch.profiles(), { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  if (request.method === 'GET' && path === '/twitch-tournament') return Response.json(await twitch.observe(), { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  if (request.method !== 'GET' || !['/radar', '/leagues', '/calendar', '/discovery', '/coverage', '/inventory', '/live'].includes(path)) return new Response(null, { status: 404 });
  // No Liquipedia adapter is active: schema, access and rights remain unverified.
  return Response.json(path === '/live' ? liveFeed.project() : path === '/inventory' ? inventory.project() : path === '/coverage' ? calendar.coverage() : path === '/discovery' ? calendar.discovery() : path === '/calendar' ? selectCalendar(null, calendar.project()) : path === '/radar' ? radar.project() : radar.leagues(), { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
} });
void cycle();
void liveCycle();
console.log(`Local radar listening on loopback port ${server.port}`);
function stop() { stopped = true; if (timer) clearTimeout(timer); if (liveTimer) clearTimeout(liveTimer); server.stop(); inventoryStore.close(); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
