import assert from 'node:assert/strict';
import test from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { listArchives } from './archives.js';

const [countries, flags] = listArchives().map(({ bytes }) => unzipSync(bytes));

test('the countries zip has the data, its sources and the Unicode notice', () => {
  assert.deepEqual(Object.keys(countries).sort(), [
    'SOURCES.txt',
    'UNICODE-LICENSE.txt',
    'countries.csv',
    'countries.json',
    'population.csv',
  ]);
  assert.match(strFromU8(countries['UNICODE-LICENSE.txt']), /COPYRIGHT AND PERMISSION NOTICE[\s\S]*Unicode, Inc\./);

  for (const source of ['Unicode CLDR', 'GeoNames', 'World Bank', 'Wikidata']) {
    assert.match(strFromU8(countries['SOURCES.txt']), new RegExp(source));
  }
});

test('the CSV in the zip has calling codes without a plus', () => {
  const lines = strFromU8(countries['countries.csv']).split('\n');

  assert.ok(
    lines
      .find((line) => line.startsWith('ID,'))
      .split(',')
      .includes('62'),
  );
  assert.doesNotMatch(strFromU8(countries['countries.csv']), /(^|,)\+/m);
});

test('the flags zip has each flag and its licence', () => {
  assert.equal(Object.keys(flags).length, 263);
  assert.match(strFromU8(flags['LICENSE.txt']), /OpenMoji.*CC BY-SA 4\.0/);
});
