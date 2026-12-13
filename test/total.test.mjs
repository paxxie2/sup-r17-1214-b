import assert from 'node:assert/strict';
import test from 'node:test';
import { totalCents } from '../src/math.mjs';

test('totalCents sums mixed positive, negative and zero values', () => {
  assert.equal(totalCents([100, -25, 0]), 75);
});

test('totalCents returns zero for an empty list', () => {
  assert.equal(totalCents([]), 0);
});

test('totalCents does not mutate the input list', () => {
  const values = [100, -25, 0];
  const snapshot = [...values];
  const lengthBefore = values.length;

  const total = totalCents(values);

  assert.equal(total, 75);
  assert.equal(values.length, lengthBefore);
  assert.deepEqual(values, snapshot);
});
