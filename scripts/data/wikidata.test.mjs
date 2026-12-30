import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRecords,
  checkLeaderDiff,
  currentCapitals,
  currentHolders,
  holdNewLeaders,
  pickItems,
  validate,
  withRetry,
} from './wikidata.mjs';

const uri = (id) => ({ value: `http://www.wikidata.org/entity/${id}` });
const literal = (value) => ({ value: String(value) });

// One row of an answer of the query service. A field is absent when Wikidata has nothing.
function statement(item, property, value, { rank = 'Normal', start, precision = 11, end, ...rest } = {}) {
  return {
    item: uri(item),
    property: literal(property),
    value: uri(value),
    valueEn: literal(`${value} en`),
    valueTitle: literal(`${value} en`),
    rank: literal(`http://wikiba.se/ontology#${rank}Rank`),
    ...(start && { start: literal(`${start}T00:00:00Z`), precision: literal(precision) }),
    ...(end && { end: literal(`${end}T00:00:00Z`) }),
    ...Object.fromEntries(Object.entries(rest).map(([key, text]) => [key, literal(text)])),
  };
}

const officeRow = (item, property, id) => ({ item: uri(item), property: literal(property), office: uri(id) });

// A "position held" statement on the entry of a person.
function position(person, id, { start, precision = 11, end, death } = {}) {
  return {
    person: uri(person),
    office: uri(id),
    ...(start && { start: literal(`${start}T00:00:00Z`), precision: literal(precision) }),
    ...(end && { end: literal(`${end}T00:00:00Z`) }),
    ...(death && { death: literal(`${death}T00:00:00Z`) }),
  };
}

const holderRow = (person, id, start) => position(person, id, { start });

const holders = (rows) => currentHolders(rows, '2026-12-30').map((holder) => holder.id);
const office = (value, options) => statement('Q1', 'headOfState', value, { start: '2020-05-01', ...options });

test('a holder needs a start date and no end', () => {
  assert.deepEqual(holders([office('Q10')]), ['Q10']);
  assert.deepEqual(holders([office('Q10', { start: null })]), []);
  assert.deepEqual(holders([office('Q10', { end: '2021-01-01' })]), []);
  assert.deepEqual(holders([office('Q10', { start: '2027-01-01' })]), []);
});

// Seen on Wikidata: the English name of a prime minister was changed to the name of another person.
test('the name of a leader is the title of their article, without the part in brackets', () => {
  const [holder] = currentHolders(
    [office('Q10', { valueEn: 'Hugo Chávez', valueId: 'Hugo Chávez', valueTitle: 'Mark Phillips (politician)' })],
    '2026-12-30',
  );

  assert.deepEqual(holder.name, { en: 'Mark Phillips', id: 'Mark Phillips' });
});

test('a person without an article is not shown, whatever the labels say', () => {
  const { valueTitle: _, ...without } = office('Q10', { valueMul: 'Ada' });

  assert.deepEqual(holders([without]), []);
});

test('a preferred statement hides the normal ones, and several current holders all count', () => {
  assert.deepEqual(holders([office('Q10'), office('Q11', { rank: 'Preferred' })]), ['Q11']);
  assert.deepEqual(holders([office('Q12'), office('Q11')]), ['Q11', 'Q12']);
});

// Q1 has the offices Q90 (head of state) and Q91 (head of government).
const OFFICE_ROWS = [officeRow('Q1', 'headOfState', 'Q90'), officeRow('Q1', 'headOfGovernment', 'Q91')];
const ofQ1 = (statements, positions, holdersOfOffice = [], offices = OFFICE_ROWS) =>
  buildRecords({ XX: { item: 'Q1', partOf: null } }, statements, offices, positions, holdersOfOffice, '2026-12-30').XX;
const inOffice = (positions, statements = [office('Q10')], holdersOfOffice = []) =>
  ofQ1(statements, positions, holdersOfOffice).headOfState.map((holder) => holder.id);

test('a leader also needs a position on their own entry, without an end, and must be alive', () => {
  assert.deepEqual(inOffice([position('Q10', 'Q90')]), ['Q10']);
  assert.deepEqual(inOffice([]), []);
  assert.deepEqual(inOffice([position('Q10', 'Q91')]), []);
  assert.deepEqual(inOffice([position('Q10', 'Q90', { end: '2021-01-01' })]), []);
  assert.deepEqual(inOffice([position('Q10', 'Q90', { death: '2025-01-01' })]), []);
  // An earlier term that ended does not hide the current one.
  assert.deepEqual(inOffice([position('Q10', 'Q90', { end: '2019-01-01' }), position('Q10', 'Q90')]), ['Q10']);
});

test('a normal statement does not replace a preferred one that is not proven', () => {
  const statements = [office('Q10'), office('Q11', { rank: 'Preferred' })];

  assert.deepEqual(inOffice([position('Q10', 'Q90')], statements), []);
});

test('one person in both offices takes the start date from the entry that has one', () => {
  const positions = [position('Q10', 'Q90'), position('Q10', 'Q91')];
  const government = (options) => statement('Q1', 'headOfGovernment', 'Q10', options);
  const dated = ofQ1([office('Q10', { start: '2024-10-20' }), government({})], positions);

  assert.equal(dated.headOfState[0].since, '2024-10-20');
  assert.equal(dated.headOfGovernment[0].since, '2024-10-20');

  const reverse = ofQ1([office('Q10', { start: null }), government({ start: '2019', precision: 9 })], positions);

  assert.equal(reverse.headOfState[0].since, '2019');

  const neither = ofQ1([office('Q10', { start: null }), government({})], positions);

  assert.deepEqual([neither.headOfState, neither.headOfGovernment], [[], []]);
});

// Another open "position held" of the office Q90.
const also = (person, start, options) => holderRow(person, 'Q90', start, options);

test('somebody else who took the office later, and is no current entry, hides the holder', () => {
  const mine = [position('Q10', 'Q90', { start: '2019-05-01' })];
  const withOther = (other) => inOffice(mine, [office('Q10')], [other]);

  assert.deepEqual(withOther(also('Q20', '2021-01-01')), []);
  assert.deepEqual(withOther(also('Q20', '2018-01-01')), ['Q10']);
  assert.deepEqual(withOther(also('Q20', '2019-05-01')), ['Q10']);
  assert.deepEqual(withOther(also('Q10', '2021-01-01')), ['Q10']);
  // Not in office yet.
  assert.deepEqual(withOther(also('Q20', '2027-01-01')), ['Q10']);
});

test('two current entries of a country do not hide each other', () => {
  const positions = [position('Q10', 'Q90', { start: '2019' }), position('Q20', 'Q90', { start: '2025' })];
  const statements = [office('Q10'), office('Q20', { start: '2025-05-31' })];
  const holdersOfOffice = [also('Q10', '2019-01-01'), also('Q20', '2025-05-31')];

  assert.deepEqual(inOffice(positions, statements, holdersOfOffice), ['Q10', 'Q20']);
});

test('the start of the position of the person counts, and without one that of the country entry', () => {
  const entry = [office('Q10', { start: '2007-01-10' })];
  const later = [also('Q20', '2025-02-18')];

  assert.deepEqual(inOffice([position('Q10', 'Q90', { start: '2025-02-18' })], entry, later), ['Q10']);
  assert.deepEqual(inOffice([position('Q10', 'Q90')], entry, later), []);
});

test('a date that is only a year is not earlier than a day in that year', () => {
  const mine = [position('Q10', 'Q90', { start: '2024-01-01', precision: 9 })];

  assert.deepEqual(inOffice(mine, [office('Q10')], [also('Q20', '2024-03-01')]), ['Q10']);
  assert.deepEqual(inOffice(mine, [office('Q10')], [also('Q20', '2025-03-01')]), []);
});

test('a holder stays when one of the proven offices has nobody newer', () => {
  const offices = [...OFFICE_ROWS, officeRow('Q1', 'headOfState', 'Q92')];
  const positions = [position('Q10', 'Q90', { start: '2019-05-01' }), position('Q10', 'Q92', { start: '2019-05-01' })];
  const records = ofQ1([office('Q10')], positions, [also('Q20', '2021-01-01')], offices);

  assert.equal(records.headOfState.length, 1);
});

test('a person with two current statements shows once, since the latest start', () => {
  const rows = [office('Q10', { start: '2019-10-20' }), office('Q10', { start: '2024-10-20' })];

  for (const order of [rows, rows.toReversed()]) {
    assert.deepEqual(
      currentHolders(order, '2026-12-30').map((holder) => holder.since),
      ['2024-10-20'],
    );
  }
});

test('a date is only as exact as Wikidata knows it', () => {
  const [holder] = currentHolders([office('Q10', { precision: 9 })], '2026-12-30');

  assert.equal(holder.since, '2020');
});

test('a position that starts in the future is not open', () => {
  assert.deepEqual(inOffice([position('Q10', 'Q90', { start: '2027-01-01' })]), []);
  assert.deepEqual(inOffice([position('Q10', 'Q90', { start: '2026-12-30' })]), ['Q10']);
});

test('only an entry of the same office that has started shares the office with a later holder', () => {
  const positions = [position('Q10', 'Q90', { start: '2019' }), position('Q20', 'Q90', { start: '2025' })];
  const holdersOfOffice = [also('Q20', '2025-05-31')];
  const government = statement('Q1', 'headOfGovernment', 'Q20', { start: '2025-05-31' });
  const notStarted = office('Q20', { start: '2027-01-01' });
  const undated = office('Q20', { start: null });

  for (const entry of [government, notStarted, undated]) {
    assert.deepEqual(inOffice(positions, [office('Q10'), entry], holdersOfOffice), []);
  }
});

test('a capital and a membership that start later do not count yet', () => {
  const rows = [
    statement('Q1', 'capital', 'Q20'),
    statement('Q1', 'capital', 'Q21', { start: '2027-01-01' }),
    statement('Q1', 'member', 'Q1065', { start: '2027-01-01' }),
  ];
  const record = ofQ1(rows, []);

  assert.deepEqual(
    record.capitals.map((capital) => capital.id),
    ['Q20'],
  );
  assert.equal(record.member, false);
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
    [officeRow('Q35', 'headOfState', 'Q90'), officeRow('Q35', 'headOfGovernment', 'Q91')],
    [position('Q10', 'Q90'), position('Q11', 'Q91')],
    [],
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

const one = (count) => leaders(count, 'Q');
const none = (count) =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => [`C${index}`, { headOfState: [] }]));
const kept = (count, lost) => ({ ...one(count), ...none(lost) });

test('a single loss is normal, more than 10 at once stop the run', () => {
  assert.doesNotThrow(() => checkLeaderDiff(one(20), kept(20, 1)));
  assert.doesNotThrow(() => checkLeaderDiff(one(20), kept(20, 10)));
  assert.throws(() => checkLeaderDiff(one(20), kept(20, 11)), /would lose 11 leaders/);
});

test('a gateway error or a timeout is asked once more, other errors are not', async () => {
  const failing = (error) => {
    let calls = 0;
    const request = async () => {
      calls += 1;

      if (calls === 1) {
        throw error;
      }

      return calls;
    };

    return withRetry(request, 0);
  };

  assert.equal(await failing(new Error('https://example.org: HTTP 502')), 2);
  assert.equal(await failing(new DOMException('too slow', 'TimeoutError')), 2);
  // What fetch throws when the connection itself times out.
  assert.equal(await failing(new TypeError('fetch failed', { cause: { code: 'ETIMEDOUT' } })), 2);
  await assert.rejects(failing(new Error('https://example.org: HTTP 400')), /HTTP 400/);
  await assert.rejects(
    withRetry(() => Promise.reject(new Error('https://example.org: HTTP 502')), 0),
    /HTTP 502/,
  );
});

const country = (...ids) => ({ XX: { headOfState: ids.map((id) => ({ id })), headOfGovernment: [] } });
const shown = (records) => records.XX.headOfState.map((holder) => holder.id);

test('the first import shows its leaders at once', () => {
  assert.deepEqual(holdNewLeaders(undefined, country('Q1'), '2026-10-05'), country('Q1'));
});

test('a country that the old file does not have waits like any other', () => {
  const first = holdNewLeaders({}, country('Q1'), '2026-10-05');

  assert.deepEqual(shown(first), []);
  assert.deepEqual(holdNewLeaders(first, country('Q1'), '2026-10-12'), country('Q1'));
});

test('a new leader waits until the next weekly run finds the same person', () => {
  const first = holdNewLeaders(country('Q1'), country('Q1', 'Q2'), '2026-10-05');

  assert.deepEqual(shown(first), ['Q1']);

  const byHand = holdNewLeaders(first, country('Q1', 'Q2'), '2026-10-06');

  assert.deepEqual(shown(byHand), ['Q1']);
  assert.deepEqual(holdNewLeaders(byHand, country('Q1', 'Q2'), '2026-10-12'), country('Q1', 'Q2'));
});

test('a leader who is no longer found goes at once, and the successor waits', () => {
  assert.deepEqual(holdNewLeaders(country('Q1'), country(), '2026-10-05'), country());

  const first = holdNewLeaders(country('Q1'), country('Q2'), '2026-10-05');

  assert.deepEqual(shown(first), []);
  assert.deepEqual(holdNewLeaders(first, country('Q2'), '2026-10-12'), country('Q2'));
});

test('a change that is gone in the next run never shows', () => {
  const first = holdNewLeaders(country('Q1'), country('Q1', 'Q2'), '2026-10-05');
  const reverted = holdNewLeaders(first, country('Q1'), '2026-10-12');

  assert.deepEqual(reverted, country('Q1'));
  // When it comes back, it waits again.
  assert.deepEqual(shown(holdNewLeaders(reverted, country('Q1', 'Q2'), '2026-10-19')), ['Q1']);

  const another = holdNewLeaders(first, country('Q1', 'Q3'), '2026-10-12');

  assert.deepEqual(shown(another), ['Q1']);
  assert.deepEqual(shown(holdNewLeaders(another, country('Q1', 'Q3'), '2026-10-19')), ['Q1', 'Q3']);
});

test('a new date or name of the same person waits, and the old one stays', () => {
  const dated = (since) => ({ XX: { headOfState: [{ id: 'Q1', since }], headOfGovernment: [] } });
  const first = holdNewLeaders(dated('2020'), dated('2021'), '2026-10-05');

  assert.equal(first.XX.headOfState[0].since, '2020');
  assert.deepEqual(holdNewLeaders(first, dated('2021'), '2026-10-12'), dated('2021'));
});

test('a change that already waits does not count again', () => {
  const waiting = Object.fromEntries(
    Array.from({ length: 16 }, (_, index) => [
      `C${index}`,
      { headOfState: [], pending: { headOfState: [{ id: `new${index}`, seen: '2026-10-05' }] } },
    ]),
  );

  assert.doesNotThrow(() => checkLeaderDiff(waiting, leaders(16, 'new')));
});

test('an answer needs 140 countries with a head of state and 110 with a head of government', () => {
  const answer = (states, governments) =>
    Object.fromEntries(
      Array.from({ length: 250 }, (_, index) => [
        `C${index}`,
        {
          member: index < 193,
          capitals: [{}],
          headOfState: index < states ? [{}] : [],
          headOfGovernment: index < governments ? [{}] : [],
        },
      ]),
    );

  assert.doesNotThrow(() => validate(answer(140, 110)));
  assert.throws(() => validate(answer(139, 110)), /a head of state/);
  assert.throws(() => validate(answer(140, 109)), /a head of government/);
});

test('an answer with too few countries is rejected', () => {
  assert.throws(
    () => validate({ DK: { member: true, capitals: [], headOfState: [], headOfGovernment: [] } }),
    /Wikidata: 1 countries/,
  );
});
