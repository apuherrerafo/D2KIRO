import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function validateFiles(repo, extracted, files) {
  const errors = [];
  for (const path of files) {
    if (!['apps/web/', 'apps/live-radar/', 'apps/live-signal/', 'deploy/staging/'].some(prefix => path.startsWith(prefix))) throw new Error(`Ruta fuera del alcance: ${path}`);
    if (path.split('/').some(part => part === '..' || part.startsWith('.env'))) throw new Error(`Ruta no permitida: ${path}`);
    const a = resolve(repo, path), b = resolve(extracted, path);
    if (!a.startsWith(resolve(repo) + sep) || !b.startsWith(resolve(extracted) + sep)) throw new Error('Ruta inválida');
    try {
      const [sa, sb] = await Promise.all([lstat(a), lstat(b)]);
      if (!sa.isFile() || !sb.isFile()) { errors.push(path); continue; }
      const digest = data => createHash('sha256').update(data).digest('hex');
      const [aa, bb] = await Promise.all([readFile(a), readFile(b)]);
      if (digest(aa) !== digest(bb)) errors.push(path);
    } catch (error) { if (error.code === 'ENOENT') errors.push(path); else throw error; }
  }
  return errors;
}

export async function verifyArchive(repo) {
  const listing = execFileSync('git', ['ls-files', '-z', '--', 'apps/web', 'apps/live-radar', 'apps/live-signal', 'deploy/staging'], { cwd: repo }).toString().split('\0').filter(Boolean);
  if (!listing.some(p => p.startsWith('apps/web/'))) throw new Error('No hay archivos web versionados.');
  if (listing.includes('apps/web/features/landing/components/LiveWidget.tsx') && !listing.includes('apps/live-radar/server.mjs')) throw new Error('El widget LIVE está incluido, pero falta el radar versionado.');
  if (listing.includes('apps/web/features/landing/components/LiveWidget.tsx') && !['apps/live-signal/server.mjs', 'deploy/staging/Dockerfile', 'deploy/staging/start-isolated.sh', 'deploy/staging/.dockerignore', 'deploy/staging/.railwayignore'].every(path => listing.includes(path))) throw new Error('Faltan la señal o archivos del paquete de staging.');
  const temp = await mkdtemp(join(tmpdir(), 'gg-release-input-'));
  try {
    const args = ['archive', '--format=tar', 'HEAD', '--', 'apps/web'];
    if (listing.some(p => p.startsWith('apps/live-radar/'))) args.push('apps/live-radar');
    if (listing.some(p => p.startsWith('apps/live-signal/'))) args.push('apps/live-signal');
    if (listing.some(p => p.startsWith('deploy/staging/'))) args.push('deploy/staging');
    const archive = execFileSync('git', args, { cwd: repo, maxBuffer: 200 * 1024 * 1024 });
    await mkdir(temp, { recursive: true });
    execFileSync('tar', ['-xf', '-', '-C', temp], { input: archive });
    const missing = await validateFiles(repo, temp, listing);
    return { count: listing.length, radar: listing.some(p => p.startsWith('apps/live-radar/')), missing };
  } finally { await rm(temp, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await verifyArchive(process.cwd());
    if (!result.radar) console.log('Radar no versionado: esta comprobación no certifica LIVE.');
    if (result.missing.length) { console.error('Archivos ausentes o diferentes:', result.missing.join(', ')); process.exitCode = 1; }
    else console.log(`Archivo Git verificado: ${result.count} archivos web/radar.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
