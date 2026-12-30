import assert from 'node:assert/strict';
import test from 'node:test';
import { checkNothingLost, fetchText } from './common.mjs';

test('only HTTP 200 counts as a good answer', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response('half of it', { status: 206 }));

  await assert.rejects(fetchText('https://example.org'), /HTTP 206/);
});

const places = (codes, record) => Object.fromEntries(codes.map((code) => [code, record]));
const before = places(['A', 'B', 'C', 'D', 'E'], { capital: 'x', languages: ['en'], area: 1 });
const emptied = (codes, field, value) => ({ ...before, ...places(codes, { ...before.A, [field]: value }) });

test('a country that the old file has must not be gone', () => {
  const after = places(['A', 'B', 'C', 'D', 'F'], before.A);

  assert.throws(() => checkNothingLost('Test', before, after), /Test: E is gone/);
});

test('a field can be emptied in 3 countries at once, not in 4', () => {
  assert.doesNotThrow(() => checkNothingLost('Test', before, emptied(['A', 'B', 'C'], 'capital', null)));
  assert.throws(
    () => checkNothingLost('Test', before, emptied(['A', 'B', 'C', 'D'], 'capital', null)),
    /A, B, C, D would lose "capital"/,
  );
  assert.throws(
    () => checkNothingLost('Test', before, emptied(['A', 'B', 'C', 'D'], 'languages', [])),
    /would lose "languages"/,
  );
});
