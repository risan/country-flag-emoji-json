import assert from 'node:assert/strict';
import test from 'node:test';
import { toCsv } from './csv.js';

const cell = (value) => toCsv(['a'], [[value]]).slice(2, -1);

test('a text that a spreadsheet would run as a formula is kept as text', () => {
  for (const text of ['=1+1', '+1-268', '-2+3', '@SUM(A1)', '\t=1', '\u0001x']) {
    assert.equal(cell(text), `'${text}`);
  }

  assert.equal(cell('=HYPERLINK("x","y")'), `"'=HYPERLINK(""x"",""y"")"`);
});

test('a number stays a number', () => {
  for (const value of [-0.5, 12, '-7', '62', '1-268']) {
    assert.equal(cell(value), String(value));
  }
});

test('a carriage return is quoted, and cannot start a line of its own', () => {
  assert.equal(cell('a\r=1'), '"a\r=1"');
  assert.equal(cell('\r=1'), `"'\r=1"`);
});
