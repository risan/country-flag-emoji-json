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

test('an office without a holder has no row', () => {
  assert.deepEqual(offices({ headOfState: [ada, ben], headOfGovernment: [] }), ['state']);
  assert.deepEqual(offices({ headOfState: [], headOfGovernment: [] }), []);
});
