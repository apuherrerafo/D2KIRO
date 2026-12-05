import { createSignal, POLL_MS } from './signal.mjs';

const signal = createSignal();
const key = process.env.STEAM_WEB_API_KEY || process.env.STEAM_API_KEY;
const portText = process.env.LIVE_SIGNAL_PORT || '3219';
const port = Number(portText);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('Invalid LIVE_SIGNAL_PORT');
let stopped = false;
let timer;
async function poll() {
  if (!key) { signal.fail(); return; }
  try {
    const url = new URL('https://api.steampowered.com/IDOTA2Match_570/GetLiveLeagueGames/v1/');
    url.searchParams.set('key', key);
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'error', headers: { accept: 'application/json' } });
    if (!response.ok || !response.body) throw new Error('upstream_error');
    const reader = response.body.getReader();
    const chunks = []; let length = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 8 * 1024 * 1024) { await reader.cancel(); throw new Error('response_too_large'); }
      chunks.push(value);
    }
    const body = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    signal.ingest(JSON.parse(new TextDecoder().decode(body)), Date.now());
  } catch { signal.fail(); }
}
async function cycle() { await poll(); if (!stopped) timer = setTimeout(cycle, POLL_MS); }
const server = Bun.serve({
  hostname: '127.0.0.1', port,
  fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.pathname !== '/live-signal') return new Response(null, { status: 404 });
    return Response.json(signal.read(Date.now()), { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  },
});
void cycle();
console.log(`Live signal listening on loopback port ${server.port}`);
function shutdown() { stopped = true; if (timer) clearTimeout(timer); server.stop(); }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
