import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateFiles } from './release-input-integrity.mjs';

test('detecta ausencia y cambios en web y radar dentro del paquete', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'input-check-'));
  try {
    for (const p of ['source/apps/web', 'source/apps/live-radar', 'source/apps/live-signal', 'package/apps/web', 'package/apps/live-radar', 'package/apps/live-signal']) await mkdir(join(dir, p), { recursive: true });
    const files = ['apps/web/page.tsx', 'apps/live-radar/server.mjs', 'apps/live-signal/server.mjs'];
    await writeFile(join(dir, 'source', files[0]), 'web nueva');
    await writeFile(join(dir, 'source', files[1]), 'radar nuevo');
    await writeFile(join(dir, 'source', files[2]), 'signal nueva');
    await writeFile(join(dir, 'package', files[0]), 'web anterior');
    assert.deepEqual(await validateFiles(join(dir, 'source'), join(dir, 'package'), files), files);
    for (const [file, content] of [[files[0], 'web nueva'], [files[1], 'radar nuevo'], [files[2], 'signal nueva']]) await writeFile(join(dir, 'package', file), content);
    assert.deepEqual(await validateFiles(join(dir, 'source'), join(dir, 'package'), files), []);
    await assert.rejects(validateFiles(join(dir, 'source'), join(dir, 'package'), ['apps/web/.env.local']));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
