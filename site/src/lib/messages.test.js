import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = async (locale) => JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url)));
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test('both languages have the same messages with the same placeholders', async () => {
  const [en, id] = await Promise.all([read('en'), read('id')]);

  assert.deepEqual(Object.keys(id), Object.keys(en));

  for (const [key, text] of Object.entries(en)) {
    assert.deepEqual(placeholders(id[key]), placeholders(text), key);
  }
});
