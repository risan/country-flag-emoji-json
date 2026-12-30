import assert from 'node:assert/strict';
import test from 'node:test';
import { sparklineGeometry } from './sparkline-geometry.js';

test('sparkline geometry handles gains, losses, flat prices, and missing data', () => {
  assert.equal(sparklineGeometry([3, 5]).tone, 'gain');
  assert.equal(sparklineGeometry([5, 3]).tone, 'loss');
  assert.equal(sparklineGeometry([4, 4]).tone, 'flat');
  assert.equal(sparklineGeometry([4, 4]).path, 'M3,12L93,12');
  assert.equal(sparklineGeometry([]), null);
  assert.equal(sparklineGeometry([null, null]), null);
  assert.equal(sparklineGeometry(undefined), null);
});

test('a missing value leaves a gap and the other points keep their place', () => {
  const { path, end } = sparklineGeometry([1, 2, null, 4, 5]);

  assert.equal(path, 'M3,21L25.5,16.5M70.5,7.5L93,3');
  assert.deepEqual(end, { x: 93, y: 3 });
});

test('rounding noise is a flat line', () => {
  assert.equal(sparklineGeometry([3.75, 3.7500000000000004, 3.75]).path, 'M3,12L48,12L93,12');
  assert.equal(sparklineGeometry([3.75, 3.7500000000000004]).tone, 'flat');
});

test('a value between two gaps is a dot, wherever it is', () => {
  const dots = (series) => sparklineGeometry(series).path.match(/M[\d.]+,[\d.]+h0/g)?.length ?? 0;

  assert.equal(dots([1, 2, null, 4, null, 6, 7]), 1);
  assert.equal(dots([1, null, 3, 4]), 1);
  assert.equal(dots([1, 2, null, 4]), 1);
  assert.equal(dots([5]), 1);
  assert.equal(dots([1, 2, null, 4, 5]), 0);
});

test('the first known value is the level that the others are compared with', () => {
  assert.equal(sparklineGeometry([null, 1, 3, 2]).start.y, 21);
  assert.equal(sparklineGeometry([3, 1]).start.y, 3);
});

test('values with years are placed by their year', () => {
  assert.equal(sparklineGeometry([1, 2, 3], 96, 24, 3, [1990, 2015, 2020]).path, 'M3,21L78,12L93,3');
});
