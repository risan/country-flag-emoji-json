import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRecords, checkLeaderDiff, currentCapitals, currentHolders, pickItems, validate } from './wikidata.mjs';

const uri = (id) => ({ value: `http://www.wikidata.org/entity/${id}` });
const literal = (value) => ({ value: String(value) });

// One row of an answer of the query service. A field is absent when Wikidata has nothing.
function statement(
  item,
  property,
  value,
  { rank = 'Normal', start, precision = 11, end, references = 1, ...rest } = {},
) {
  return {
    item: uri(item),
    property: literal(property),
    value: uri(value),
    valueEn: literal(`${value} en`),
    rank: literal(`http://wikiba.se/ontology#${rank}Rank`),
    references: literal(references),
    ...(start && { start: literal(`${start}T00:00:00Z`), precision: literal(precision) }),
    ...(end && { end: literal(`${end}T00:00:00Z`) }),
    ...Object.fromEntries(Object.entries(rest).map(([key, text]) => [key, literal(text)])),
  };
}

// A value with a label in "mul" only.
const withoutEnglish = (row) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'valueEn'));

const holders = (rows) => currentHolders(rows, '2026-12-30').map((holder) => holder.id);
const office = (value, options) => statement('Q1', 'headOfState', value, { start: '2020-05-01', ...options });

test('a holder needs a start date and a reference, and no end', () => {
  assert.deepEqual(holders([office('Q10')]), ['Q10']);
  assert.deepEqual(holders([office('Q10', { start: null })]), []);
  assert.deepEqual(holders([office('Q10', { references: 0 })]), []);
  assert.deepEqual(holders([office('Q10', { end: '2021-01-01' })]), []);
  assert.deepEqual(holders([office('Q10', { start: '2027-01-01' })]), []);
});

// Seen on Wikidata: the English name of a prime minister was changed to the name of another person.
test('an English name that shares no word with the other names of the person is not trusted', () => {
  const named = (valueEn, others) => holders([office('Q10', { valueEn, ...others })]);

  assert.deepEqual(named('Hugo Chávez', { valueMul: 'Mark Phillips' }), []);
  assert.deepEqual(named('Hugo Chávez', { valueTitle: 'Mark Phillips (Guyanese politician)' }), []);
  assert.deepEqual(named('Pushpa Kamal Dahal', { valueMul: 'Prachanda', valueTitle: 'Pushpa Kamal Dahal' }), ['Q10']);
  assert.deepEqual(named('Frederik X of Denmark', { valueMul: 'Frederik X' }), ['Q10']);
  assert.deepEqual(named('Delcy Rodriguez', { valueMul: 'Delcy Rodríguez' }), ['Q10']);
  assert.deepEqual(named('Han Seong-sook', { valueMul: '한성숙' }), ['Q10']);
});

test('a preferred statement hides the normal ones, and several current holders all count', () => {
  assert.deepEqual(holders([office('Q10'), office('Q11', { rank: 'Preferred' })]), ['Q11']);
  assert.deepEqual(holders([office('Q12'), office('Q11')]), ['Q11', 'Q12']);
});

test('a date is only as exact as Wikidata knows it, and a name in all languages is enough', () => {
  const [holder] = currentHolders([withoutEnglish(office('Q10', { precision: 9, valueMul: 'Ada' }))], '2026-12-30');

  assert.equal(holder.since, '2020');
  assert.deepEqual(holder.name, { en: 'Ada', id: 'Ada' });
});

test('every current capital shows with its roles', () => {
  const capitals = currentCapitals([
    statement('Q1', 'capital', 'Q20', {
      roleEn: 'legislature',
      roleId: 'legislatif',
      coordinates: 'Point(18.4 -33.9)',
    }),
    statement('Q1', 'capital', 'Q21', { rank: 'Preferred' }),
    statement('Q1', 'capital', 'Q22', { end: '1999-01-01' }),
  ]);

  assert.deepEqual(capitals, [
    {
      id: 'Q20',
      name: { en: 'Q20 en', id: 'Q20 en' },
      lat: -33.9,
      lon: 18.4,
      roles: [{ en: 'legislature', id: 'legislatif' }],
    },
    { id: 'Q21', name: { en: 'Q21 en', id: 'Q21 en' }, lat: null, lon: null, roles: [] },
  ]);
});

test('a capital with two sets of coordinates gets the same one on every run', () => {
  const rows = ['Point(36.4 33.5)', 'Point(36.2 33.4)'].map((coordinates) =>
    statement('Q1', 'capital', 'Q20', { coordinates }),
  );

  assert.deepEqual(currentCapitals(rows), currentCapitals(rows.toReversed()));
});

const item = (code, id, links, country) => ({
  code: literal(code),
  item: uri(id),
  links: literal(links),
  ...(country && { country: uri(country) }),
});

test('the best known item is the country, and a territory knows whom it belongs to', () => {
  const items = pickItems(
    [
      item('DK', 'Q35', 300, 'Q756617'),
      item('GL', 'Q223', 200, 'Q756617'),
      item('CY', 'Q229', 300, 'Q229'),
      item('CY', 'Q644636', 60, 'Q145'),
      item('GB', 'Q145', 300, 'Q145'),
    ],
    ['CY', 'DK', 'GB', 'GL'],
  );

  assert.deepEqual(items.GL, { item: 'Q223', partOf: 'DK' });
  assert.deepEqual(items.CY, { item: 'Q229', partOf: null });
});

test('the UN seat of the Kingdom of Denmark counts for Denmark, its offices do not', () => {
  const records = buildRecords(
    { DK: { item: 'Q35', partOf: null } },
    [
      statement('Q756617', 'member', 'Q1065'),
      statement('Q756617', 'headOfState', 'Q10', { start: '2020-01-01' }),
      statement('Q35', 'headOfGovernment', 'Q11', { start: '2020-01-01' }),
    ],
    '2026-12-30',
  );

  assert.equal(records.DK.member, true);
  assert.deepEqual(records.DK.headOfState, []);
  assert.equal(records.DK.headOfGovernment[0].id, 'Q11');
});

const leaders = (count, id) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index) => [`C${index}`, { headOfState: [{ id: `${id}${index}` }] }]),
  );

test('15 new leaders pass, 16 do not', () => {
  assert.doesNotThrow(() => checkLeaderDiff(leaders(15, 'old'), leaders(15, 'new')));
  assert.throws(() => checkLeaderDiff(leaders(16, 'old'), leaders(16, 'new')), /would change 16 leaders/);
});

test('one lost leader stops the run, also one of several', () => {
  const two = { SM: { headOfState: [{ id: 'Q1' }, { id: 'Q2' }] } };

  assert.throws(
    () => checkLeaderDiff(two, { SM: { headOfState: [{ id: 'Q1' }] } }),
    /would lose a leader: SM headOfState/,
  );
  assert.throws(() => checkLeaderDiff(two, {}), /would lose a leader/);
  assert.doesNotThrow(() => checkLeaderDiff({}, two));
});

test('an answer with too few countries is rejected', () => {
  assert.throws(() => validate({ DK: { member: true, capitals: [], headOfState: [] } }), /Wikidata: 1 countries/);
});
