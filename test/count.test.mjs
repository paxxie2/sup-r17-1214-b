import assert from 'node:assert/strict';
import test from 'node:test';

import { acceptedCount, importRows } from '../src/schema.mjs';

test('acceptedCount counts a valid row that follows an invalid first occurrence', () => {
  const rows = [
    { id: 'a', cents: 'x' },
    { id: 'a', cents: 100 },
  ];

  assert.equal(acceptedCount(rows), 1);
  assert.equal(acceptedCount(rows), importRows(rows).ids.length);
});

test('acceptedCount does not let invalid rows reserve ids', () => {
  const rows = [
    null,
    { id: '', cents: 5 },
    { id: 'b', cents: 2.5 },
    { id: 'b', cents: 7 },
  ];

  assert.equal(acceptedCount(rows), 1);
  assert.deepEqual(importRows(rows).ids, ['b']);
});

test('acceptedCount counts duplicate ids only once', () => {
  const rows = [
    { id: 'a', cents: 100 },
    { id: 'a', cents: 50 },
    { id: 'b', cents: 1 },
    { id: 'a', cents: 25 },
  ];

  assert.equal(acceptedCount(rows), 2);
  assert.equal(acceptedCount(rows), importRows(rows).ids.length);
});

test('acceptedCount treats ids as exact, case- and whitespace-sensitive', () => {
  const rows = [
    { id: 'b', cents: 1 },
    { id: 'B', cents: 2 },
    { id: ' b', cents: 8 },
  ];

  assert.equal(acceptedCount(rows), 3);
});

test('acceptedCount counts refund rows with negative integer cents', () => {
  const rows = [
    { id: 'sale', cents: 500 },
    { id: 'refund', cents: -200 },
    { id: 'sale', cents: -50 },
  ];

  assert.equal(acceptedCount(rows), 2);
  assert.equal(importRows(rows).total, 300);
});

test('acceptedCount rejects rows whose cents are not integers', () => {
  const rows = [
    { id: 'a', cents: '5' },
    { id: 'b', cents: 1.5 },
    { id: 7, cents: 3 },
    { id: 'ok', cents: 3 },
  ];

  assert.equal(acceptedCount(rows), 1);
});

test('acceptedCount returns 0 for empty and missing input', () => {
  assert.equal(acceptedCount([]), 0);
  assert.equal(acceptedCount(null), 0);
  assert.equal(acceptedCount(undefined), 0);
});

test('acceptedCount always agrees with the importRows accepted id list', () => {
  const rows = [
    { id: 'a', cents: 1 },
    null,
    { id: 'a', cents: 2 },
    { id: 'b', cents: -3 },
    { id: 'c', cents: 'x' },
    { id: 'c', cents: 4 },
    { id: 'b', cents: 9 },
  ];

  assert.equal(acceptedCount(rows), importRows(rows).ids.length);
  assert.equal(acceptedCount(rows), 3);
});
