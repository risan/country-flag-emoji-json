import assert from 'node:assert/strict';
import test from 'node:test';
import { createCountrySearch } from './search.js';

const countries = [
  { codes: ['AT', 'AUT'], names: ['Austria', 'Austria'], other: ['Vienna', 'Wina', 'EUR', 'Euro'] },
  { codes: ['DE', 'DEU'], names: ['Germany', 'Jerman'], other: ['Berlin', 'EUR', 'Euro'] },
  { codes: ['ID', 'IDN'], names: ['Indonesia', 'Indonesia'], other: ['Jakarta', 'IDR', 'Indonesian Rupiah'] },
  { codes: ['IN', 'IND'], names: ['India', 'India'], other: ['New Delhi', 'INR', 'Indian Rupee'] },
  { codes: ['CI', 'CIV'], names: ['Côte d’Ivoire', 'Côte d’Ivoire'], other: ['Yamoussoukro'] },
];
const search = createCountrySearch(countries);
const found = (query) => search(query).map((country) => country.codes[0]);

test('finds by both names, codes, capitals and currencies', () => {
  assert.deepEqual(found('jerman'), ['DE']);
  assert.deepEqual(found('germ'), ['DE']);
  assert.deepEqual(found('deu'), ['DE']);
  assert.deepEqual(found('wina'), ['AT']);
  assert.deepEqual(found('rupiah'), ['ID']);
  assert.deepEqual(found('eur'), ['AT', 'DE']);
  assert.deepEqual(found('new del'), ['IN']);
});

test('a code ranks before a name, a name before a capital or a currency', () => {
  assert.deepEqual(found('in'), ['IN', 'ID']);
  assert.deepEqual(found('ind'), ['IN', 'ID']);
});

test('accents do not matter, and an empty query keeps the list', () => {
  assert.deepEqual(found('cote ivoire'), ['CI']);
  assert.equal(found(' ').length, countries.length);
  assert.deepEqual(found('zzz'), []);
});
