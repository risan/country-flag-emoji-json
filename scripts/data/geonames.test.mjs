import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { callingCodes, onlyFlags, parseCountryInfo, validate } from './geonames.mjs';

const sample = await readFile(new URL('fixtures/countryInfo.txt', import.meta.url), 'utf8');
const records = parseCountryInfo(sample);

test('"NA" is Namibia as a country and North America as a continent', () => {
  assert.equal(records.NA.iso3, 'NAM');
  assert.equal(records.NA.continent, 'AF');
  assert.equal(records.US.continent, 'NA');
  assert.equal(records.CA.continent, 'NA');
});

test('a cell with several languages or neighbours becomes a list', () => {
  assert.deepEqual(records.ID.languages, ['id', 'en', 'nl', 'jv']);
  assert.deepEqual(records.US.languages, ['en-US', 'es-US', 'haw', 'fr']);
  assert.deepEqual(records.ID.neighbours, ['PG', 'TL', 'MY']);
});

test('an empty cell and a 0 are unknown, not a value', () => {
  assert.equal(records.AQ.capital, null);
  assert.equal(records.AQ.population, null);
  assert.equal(records.AQ.currency, null);
  assert.deepEqual(records.AQ.callingCodes, []);
  assert.equal(records.XK.numeric, null);
  assert.equal(records.XK.tld, null);
});

test('calling codes get one plus each, also the US style with two', () => {
  assert.deepEqual(records.DO.callingCodes, ['+1-809', '+1-829']);
  assert.deepEqual(records.AX.callingCodes, ['+358-18']);
  assert.deepEqual(callingCodes('1'), ['+1']);
  assert.deepEqual(callingCodes(''), []);
});

test('only places with a flag stay, also as neighbours', () => {
  const flags = onlyFlags(records, ['ID', 'MY', 'EU']);

  assert.deepEqual(Object.keys(flags), ['ID', 'MY']);
  assert.deepEqual(flags.ID.neighbours, ['MY']);
});

test('a cut-off file is rejected', () => {
  assert.throws(() => validate(records), /GeoNames: \d+ countries/);
});

test('a row that was cut off is rejected', () => {
  const row = sample.split('\n').find((line) => line.startsWith('ID\t'));

  assert.throws(() => parseCountryInfo(row.split('\t').slice(0, 9).join('\t')), /ID has 9 cells/);
});
