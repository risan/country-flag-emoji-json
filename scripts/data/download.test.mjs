import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { clean } from '../download.js';

test('a clean download removes only the cache of the package, and accepts no cache at all', async (context) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'clean-'));

  context.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(path.join(directory, 'openmoji-17.0.0'));
  await mkdir(path.join(directory, 'openmoji-notes'));
  await writeFile(path.join(directory, 'emoji-sequences.txt'), '');
  await writeFile(path.join(directory, 'countries.json'), '[]');
  await clean(directory);

  assert.deepEqual(await readdir(directory), ['countries.json', 'openmoji-notes']);
  await assert.doesNotReject(clean(path.join(directory, 'missing')));
});
