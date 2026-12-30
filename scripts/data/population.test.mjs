import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson } from './common.mjs';
import { parsePopulation, validate } from './population.mjs';

const sample = await readJson(new URL('fixtures/worldbank.json', import.meta.url));

test('the years of each country in order, without the world and other groups', () => {
  const records = parsePopulation(sample, ['ID', 'NA', 'XK']);

  assert.deepEqual(Object.keys(records), ['ID', 'NA', 'XK']);
  assert.deepEqual(Object.keys(records.ID), ['1960', '1961', '2025']);
  assert.ok(records.ID['2025'] > records.ID['1960']);
});

test('an answer with more pages is rejected', () => {
  assert.throws(() => parsePopulation([{ pages: 2 }, []], ['ID']), /2 pages/);
});

test('too few countries are rejected', () => {
  assert.throws(() => validate(parsePopulation(sample, ['ID'])), /World Bank: 1 countries/);
});
