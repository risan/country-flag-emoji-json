import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { locatorMap, worldMap } from './world.js';

const all = JSON.parse(await readFile(new URL('../../../data/countries.json', import.meta.url)));
const places = all.filter((country) => country.status !== 'other');
const byCode = (code) => places.find((country) => country.code === code);
const map = worldMap(places);

test('the shapes belong to countries, also those without a country number', () => {
  const codes = new Set(map.paths.map((path) => path.code));

  for (const code of ['ID', 'US', 'XK', 'CY', 'SO', 'AQ']) {
    assert.ok(codes.has(code), code);
  }

  assert.equal(map.paths.filter((path) => path.code === 'SO').length, 2);
});

test('a small country gets a dot, a big one does not', () => {
  const dots = new Set(map.dots.map((dot) => dot.code));

  for (const code of ['SG', 'MV', 'TV', 'VA']) {
    assert.ok(dots.has(code), code);
  }

  assert.ok(!dots.has('ID'));
  assert.ok(map.dots.every((dot) => Number.isFinite(dot.x) && Number.isFinite(dot.y)));
});

test('the small map shows the country with its neighbours', () => {
  const locator = locatorMap(byCode('ID'), places);

  assert.match(locator.own, /^M/);
  assert.match(locator.around, /^M/);
  assert.equal(locator.ring, null);
});

test('a country without a shape is a ring at its capital, or has no map', () => {
  const tuvalu = locatorMap(byCode('TV'), places);

  assert.equal(tuvalu.own, '');
  assert.ok(tuvalu.ring);
  assert.equal(locatorMap(byCode('BV'), places), null);
});
