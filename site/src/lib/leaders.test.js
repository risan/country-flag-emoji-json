import assert from 'node:assert/strict';
import test from 'node:test';
import { leaderRows } from './leaders.js';

const ada = { id: 'Q1' };
const ben = { id: 'Q2' };
const offices = (country) => leaderRows(country).map((row) => row.office);

test('one person in both offices is one row, two people are two', () => {
  assert.deepEqual(offices({ headOfState: [ada], headOfGovernment: [ada] }), ['both']);
  assert.deepEqual(offices({ headOfState: [ada], headOfGovernment: [ben] }), ['state', 'government']);
});

test('both offices have a row, also the one without a holder', () => {
  const rows = leaderRows({ headOfState: [ada, ben], headOfGovernment: [] });

  assert.deepEqual(
    rows.map((row) => [row.office, row.holders.length]),
    [
      ['state', 2],
      ['government', 0],
    ],
  );
  assert.deepEqual(offices({ headOfState: [], headOfGovernment: [] }), ['state', 'government']);
});
