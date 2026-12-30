import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson } from './common.mjs';
import { checkHistory, parsePopulation, validate } from './population.mjs';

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

test('an answer with fewer rows than it says is rejected', () => {
  const [meta, rows] = sample;

  assert.throws(() => parsePopulation([meta, rows.slice(1)], ['ID']), /of \d+ rows/);
});

test('no country may lose a year', () => {
  const before = { ID: { 2024: 1, 2025: 2 }, SG: { 2025: 3 } };

  assert.doesNotThrow(() => checkHistory(before, { ...before, TL: { 2025: 4 } }));
  assert.throws(() => checkHistory(before, { ...before, ID: { 2025: 2 } }), /ID would lose years/);
  assert.throws(() => checkHistory(before, { ID: before.ID }), /SG would lose years/);
});
