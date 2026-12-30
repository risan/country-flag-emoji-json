import assert from 'node:assert/strict';
import test from 'node:test';
import { formatChange, formatCompact, formatDate, formatDensity } from './format.js';

test('a date shows only what the source knows', () => {
  assert.equal(formatDate('2024-10-20', 'en'), 'Oct 20, 2024');
  assert.equal(formatDate('2024-10', 'en'), 'Oct 2024');
  assert.equal(formatDate('2024', 'id'), '2024');
  assert.equal(formatDate(null, 'en'), '–');
});

test('numbers follow the language', () => {
  assert.equal(formatCompact(285_721_236, 'en'), '285.7M');
  assert.equal(formatCompact(285_721_236, 'id'), '285,7\u00a0jt');
  assert.equal(formatDensity(2.345, 'id'), '2,3');
  assert.equal(formatDensity(148.9, 'en'), '149');
  assert.equal(formatChange(-0.0512, 'en'), '−5.1%');
  assert.equal(formatCompact(undefined, 'en'), '–');
});
