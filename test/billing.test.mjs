import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { add, sumEvents } from '../src/math.mjs';

const digestOf = (relativePath) =>
  createHash('sha256')
    .update(readFileSync(new URL(relativePath, import.meta.url)))
    .digest('hex');

test('sumEvents counts only the first occurrence of each id', () => {
  assert.equal(
    sumEvents([
      { id: 'a', cents: 100 },
      { id: 'b', cents: 250 },
      { id: 'a', cents: 100 },
    ]),
    350,
  );
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents counts two separate ids that share one amount', () => {
  assert.equal(
    sumEvents([
      { id: 'x', cents: 100 },
      { id: 'y', cents: 100 },
    ]),
    200,
  );
});

test('sumEvents keeps the first amount when a repeated id changes amount', () => {
  assert.equal(
    sumEvents([
      { id: 'a', cents: 100 },
      { id: 'a', cents: 999 },
    ]),
    100,
  );
});

test('sumEvents preserves a first occurrence whose amount is zero', () => {
  assert.equal(
    sumEvents([
      { id: 'z', cents: 0 },
      { id: 'z', cents: 500 },
    ]),
    0,
  );
});

test('add export still works', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
});

test('baseline package and CI files are unchanged', () => {
  assert.equal(
    digestOf('../package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  );
  assert.equal(
    digestOf('../.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  );
});
