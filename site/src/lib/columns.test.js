import assert from 'node:assert/strict';
import test from 'node:test';
import { columnsForWidth, countriesToCsv, exportColumns, parseColumns } from './columns.js';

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

test('on a phone the CSV has what the cards show, whatever was chosen on a wider screen', () => {
  assert.deepEqual(exportColumns(390, ['continent']), ['capital', 'population', 'area', 'currency']);
  assert.deepEqual(exportColumns(1440, ['continent']), ['continent']);
});

test('the table CSV keeps a formula as text', () => {
  const csv = countriesToCsv([{ code: 'XX', name: '=1+1', status: 'member', capital: '@x' }], ['capital']);

  assert.equal(csv, "code,name,status,capital\nXX,'=1+1,member,'@x\n");
});
