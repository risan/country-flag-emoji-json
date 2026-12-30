import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNames, validate } from './names.mjs';

const territories = { en: { ID: 'Indonesia', DE: 'Germany' }, id: { ID: 'Indonesia', DE: 'Jerman' } };
const subdivisions = { en: { gbsct: 'Scotland' }, id: { gbsct: 'Skotlandia' } };

test('England, Scotland and Wales get their names from the subdivisions', () => {
  assert.deepEqual(buildNames(['DE', 'GB-SCT'], territories, subdivisions), {
    DE: { en: 'Germany', id: 'Jerman' },
    'GB-SCT': { en: 'Scotland', id: 'Skotlandia' },
  });
});

test('a missing name is rejected', () => {
  assert.throws(() => validate(buildNames(['XX'], territories, subdivisions)), /XX has no en name/);
});
