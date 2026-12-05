// Local-only process supervisor. This does not start with Windows or keep a powered-off machine online.
const server = new URL('./server.mjs', import.meta.url).pathname;
let stopped = false, child = null, timer = null;
function stop() {
  stopped = true;
  if (timer) clearTimeout(timer);
  if (child) child.kill();
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
while (!stopped) {
  const started = Date.now();
  child = Bun.spawn([process.execPath, decodeURIComponent(server.replace(/^\/(\w:)/, '$1'))], { stdin:'ignore', stdout:'inherit', stderr:'inherit', env:process.env });
  const code = await child.exited;
  child = null;
  if (stopped) break;
  console.error(`Local radar exited (${code}); restarting after a delay.`);
  const delay = Date.now() - started < 30_000 ? 15_000 : 5_000;
  await new Promise(resolve => { timer = setTimeout(resolve, delay); });
  timer = null;
}
