import assert from 'node:assert/strict';
import test from 'node:test';
import { countryHref, localeOfPath, localizeHref, unlocalizedPath } from './i18n.js';

test('pages get the language prefix, files do not', () => {
  assert.equal(localizeHref('/', 'id'), '/id/');
  assert.equal(localizeHref('/map/', 'id'), '/id/map/');
  assert.equal(countryHref('ID', 'id'), '/id/country/id/');
  assert.equal(countryHref('ID', 'en'), '/country/id/');
  assert.equal(localizeHref('/api/countries.json', 'id'), '/api/countries.json');
  assert.equal(localizeHref('/flags/ID.svg', 'id'), '/flags/ID.svg');
});

test('the path without its language', () => {
  assert.equal(unlocalizedPath('/id/flags/'), '/flags/');
  assert.equal(unlocalizedPath('/id'), '/');
  assert.equal(unlocalizedPath('/country/id/'), '/country/id/');
});

test('only the first part of a path is the language: /country/id/ is Indonesia in English', () => {
  assert.equal(localeOfPath('/country/id/'), 'en');
  assert.equal(localeOfPath('/id/country/id/'), 'id');
  assert.equal(localeOfPath('/id'), 'id');
  assert.equal(localeOfPath('/identity/'), 'en');
});
