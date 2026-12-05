// Research-only inspection of a public third-party response; not a calendar provider.
const name = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 100 && !/[\x00-\x1f\x7f]/.test(x) ? x.trim() : null;
export function inspectMatches(rows, now = Date.now()) {
  if (!Array.isArray(rows) || rows.length > 500) throw Error('invalid_response');
  const ids = new Set(), groups = new Map(), excluded = {};
  let eligible = 0;
  for (const row of rows) {
    if (typeof row?.id === 'string' && row.id.length > 0 && row.id.length <= 128) {
      if (ids.has(row.id)) throw Error('duplicate_id');
      ids.add(row.id);
    }
    const start = Date.parse(row?.startsAt);
    let reason;
    if (!Number.isFinite(start) || start <= now) reason = 'not_future';
    else if (start > now + 90 * 86400_000) reason = 'outside_horizon';
    else if (!ids.has(row?.id) || !name(row?.leagueName) || !Array.isArray(row?.teams) || row.teams.length !== 2 || row.teams.some(team => !name(team?.name))) reason = 'missing_fields';
    if (reason) { excluded[reason] = (excluded[reason] ?? 0) + 1; continue; }
    eligible++;
    const tournament = name(row.leagueName);
    groups.set(tournament, (groups.get(tournament) ?? 0) + 1);
  }
  return {received:rows.length,eligible,excluded,upstreamFreshness:'unknown',tournaments:[...groups].map(([name,matches])=>({name,matches}))};
}

if (import.meta.main) {
  try {
    const response = await fetch('https://dota.haglund.dev/v1/matches', {redirect:'error',signal:AbortSignal.timeout(10_000)});
    if (!response.ok || !response.body) throw Error('unavailable');
    const reader = response.body.getReader(), chunks = []; let bytes = 0;
    while (true) {
      const {done,value} = await reader.read(); if (done) break;
      bytes += value.byteLength; if (bytes > 1_000_000) { await reader.cancel(); throw Error('too_large'); }
      chunks.push(value);
    }
    const body = new Uint8Array(bytes); let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    console.log(JSON.stringify({...inspectMatches(JSON.parse(new TextDecoder().decode(body))),observedAt:new Date().toISOString(),cacheControl:response.headers.get('cache-control')},null,2));
  } catch { console.error('Research source unavailable or invalid'); process.exitCode = 1; }
}
