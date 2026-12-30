import assert from 'node:assert/strict';
import test from 'node:test';
import { change10y, density, mapClass, trendOf } from './metrics.js';

const years = Object.fromEntries(Array.from({ length: 66 }, (_, index) => [1960 + index, 100 + index]));

test('density needs an area and a population', () => {
  assert.equal(density({ area: 10, population: { value: 50 } }), 5);
  assert.equal(density({ area: null, population: { value: 50 } }), null);
  assert.equal(density({ area: 10, population: null }), null);
});

test('the change compares the latest year with the one 10 years before', () => {
  assert.equal(change10y(years), 165 / 155 - 1);
  assert.equal(change10y({ 2025: 100 }), null);
  assert.equal(change10y(undefined), null);
});

test('the small line has the first year, every 5th one and the latest one, each with its year', () => {
  const trend = trendOf(years);

  assert.equal(trend.years.length, 14);
  assert.deepEqual(trend.years.slice(0, 2), [1960, 1965]);
  assert.deepEqual([trend.years.at(-1), trend.values.at(-1)], [2025, 165]);
  assert.deepEqual(trendOf({ 1992: 1, 1995: 2 }).years, [1992, 1995]);
});

test('a value falls in its class of the map', () => {
  assert.equal(mapClass('density', 1), '0');
  assert.equal(mapClass('density', 10), '1');
  assert.equal(mapClass('density', 5000), '5');
  assert.equal(mapClass('change', -0.2), '0');
  assert.equal(mapClass('change', 0.05), '2');
  assert.equal(mapClass('change', null), 'none');
});
