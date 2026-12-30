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

test('the small line has every 5th year and the latest one', () => {
  const trend = trendOf(years);

  assert.equal(trend.length, 14);
  assert.equal(trend[0], 100);
  assert.equal(trend.at(-1), 165);
});

test('a value falls in its class of the map', () => {
  assert.equal(mapClass('density', 1), '0');
  assert.equal(mapClass('density', 10), '1');
  assert.equal(mapClass('density', 5000), '5');
  assert.equal(mapClass('change', -0.2), '0');
  assert.equal(mapClass('change', 0.05), '2');
  assert.equal(mapClass('change', null), 'none');
});
