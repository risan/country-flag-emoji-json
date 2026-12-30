import assert from 'node:assert/strict';
import test from 'node:test';
import { columnsForWidth, countriesToCsv, parseColumns } from './columns.js';

test('a narrow table shows fewer columns, and a card all of them', () => {
  assert.deepEqual(columnsForWidth(800), ['capital', 'population', 'area']);
  assert.equal(columnsForWidth(1440).length, 7);
  assert.equal(columnsForWidth(390).length, 7);
});

test('saved columns that no longer exist are dropped, and junk gives the default', () => {
  assert.deepEqual(parseColumns('["area","rate"]'), ['area']);
  assert.equal(parseColumns('{'), null);
  assert.equal(parseColumns(null), null);
});

test('the CSV has the shown columns, quotes a comma and leaves a missing value empty', () => {
  const country = {
    code: 'BO',
    name: 'Bolivia, Plurinational State',
    status: 'member',
    capital: 'Sucre',
    area: null,
    density: null,
  };

  assert.equal(
    countriesToCsv([country], ['capital', 'trend', 'area']),
    'code,name,status,capital,area_km2\nBO,"Bolivia, Plurinational State",member,Sucre,\n',
  );
});
