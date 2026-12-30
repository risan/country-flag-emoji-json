import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeCountries } from './merge.mjs';

const codes = ['DK', 'GL', 'TW', 'EU'];
const sources = {
  names: Object.fromEntries(codes.map((code) => [code, { en: code, id: code }])),
  geonames: {
    DK: { population: 5 },
    GL: { population: 56_000 },
    TW: { population: 23_000_000 },
  },
  population: { DK: { 2024: 5_900_000, 2025: 6_000_000 } },
  wikidata: {
    DK: { member: true, partOf: null, headOfState: [], headOfGovernment: [], capitals: [] },
    GL: { member: false, partOf: 'DK', headOfState: [], headOfGovernment: [], capitals: [] },
  },
};
const [denmark, greenland, taiwan, union] = mergeCountries(
  codes.map((code) => ({ code, emoji: code })),
  sources,
);

test('a flag is a member, a state, a territory or no country', () => {
  assert.deepEqual(
    [denmark.status, greenland.status, taiwan.status, union.status],
    ['member', 'territory', 'state', 'other'],
  );
  assert.equal(greenland.partOf, 'DK');
});

test('the population is that of the World Bank, else that of GeoNames, and says which', () => {
  assert.deepEqual(denmark.population, { value: 6_000_000, year: 2025, source: 'worldbank' });
  assert.deepEqual(taiwan.population, { value: 23_000_000, year: null, source: 'geonames' });
  assert.equal(union.population, null);
});

test('a value that no source has is null or empty, never a guess', () => {
  assert.equal(union.area, null);
  assert.equal(union.currency, null);
  assert.deepEqual(union.headOfState, []);
  assert.deepEqual(taiwan.capitals, []);
});

test('a leader in the hand-kept list is left out, only there and only in that role', () => {
  const holders = [{ id: 'Q1' }, { id: 'Q2' }];
  const [country] = mergeCountries(
    [{ code: 'DK', emoji: 'DK' }],
    {
      ...sources,
      wikidata: { DK: { member: true, headOfState: holders, headOfGovernment: holders, capitals: [] } },
    },
    [
      { country: 'DK', role: 'headOfGovernment', id: 'Q1' },
      { country: 'GL', role: 'headOfState', id: 'Q2' },
    ],
  );

  assert.deepEqual(country.headOfGovernment, [{ id: 'Q2' }]);
  assert.deepEqual(country.headOfState, holders);
});
