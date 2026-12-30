import assert from 'node:assert/strict';
import test from 'node:test';
import { capitalsOf } from './labels.js';

const capital = { name: { en: 'Astana', id: 'Astana (id)' }, roles: [] };

test('the capital of Wikidata wins over the one of GeoNames, which is only the fallback', () => {
  const names = (country, locale) => capitalsOf(country, locale).map((item) => item.name);

  assert.deepEqual(names({ capital: 'Nur-Sultan', capitals: [capital] }, 'en'), ['Astana']);
  assert.deepEqual(names({ capital: 'Nur-Sultan', capitals: [capital] }, 'id'), ['Astana (id)']);
  assert.deepEqual(names({ capital: 'Nuuk', capitals: [] }, 'id'), ['Nuuk']);
  assert.deepEqual(names({ capital: null, capitals: [] }, 'en'), []);
});
