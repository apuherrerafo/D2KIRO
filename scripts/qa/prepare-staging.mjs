import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve, join, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { verifyArchive } from './release-input-integrity.mjs';

const repo = process.cwd();
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || destination === resolve(repo) || destination.startsWith(resolve(repo) + sep)) {
  console.error('Proporciona una carpeta nueva fuera del repositorio.');
  process.exit(2);
}
let temporary;
try {
  const validation = await verifyArchive(repo);
  if (!validation.radar || validation.missing.length) throw new Error('El archivo Git no coincide con la web o falta el radar.');
  temporary = await mkdtemp(join(tmpdir(), 'gg-staging-source-'));
  const archive = execFileSync('git', ['archive', '--format=tar', 'HEAD', '--', 'apps/web', 'apps/live-radar', 'apps/live-signal', 'deploy/staging'], { cwd: repo, maxBuffer: 200 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', temporary], { input: archive });
  await mkdir(destination); // Must not exist: never overwrite a prior package.
  await cp(join(temporary, 'apps/web'), destination, { recursive: true, errorOnExist: true });
  await mkdir(join(destination, 'internal'), { recursive: true });
  await cp(join(temporary, 'apps/live-radar'), join(destination, 'internal/live-radar'), { recursive: true });
  await cp(join(temporary, 'apps/live-signal'), join(destination, 'internal/live-signal'), { recursive: true });
  for (const name of ['Dockerfile', 'start-isolated.sh', '.dockerignore', '.railwayignore']) await cp(join(temporary, 'deploy/staging', name), join(destination, name), { errorOnExist: true });
  const configPath = join(destination, 'tsconfig.json');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  config.exclude = [...new Set([...(config.exclude ?? []), '**/*.test.ts', '**/*.test.tsx', '**/*.pw.ts', '**/*.spec.ts'])];
  await writeFile(configPath, JSON.stringify(config, null, 2) + '\n');
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();
  await writeFile(join(destination, 'RELEASE_COMMIT'), revision + '\n');
  console.log(`Paquete staging preparado desde ${revision}; web y radar comprobados.`);
} catch (error) {
  console.error(`No se preparó el pase: ${error.message}`);
  process.exitCode = 1;
} finally { if (temporary) await rm(temporary, { recursive: true, force: true }); }
