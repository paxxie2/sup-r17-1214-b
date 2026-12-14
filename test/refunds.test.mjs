import assert from 'node:assert/strict';
import test from 'node:test';

import { sumEvents } from '../src/math.mjs';

const charge = (id, cents) => ({ id, cents });
const refund = (id, cents) => ({ id, kind: 'refund', cents });

test('sumEvents still totals 100 and 250 with a duplicate of the first event', () => {
  const events = [charge('a', 100), charge('b', 250), charge('a', 100)];

  assert.equal(sumEvents(events), 350);
});

test('sumEvents subtracts one 50-cent refund and ignores its duplicate', () => {
  const events = [
    charge('a', 100),
    charge('b', 250),
    charge('a', 100),
    refund('r', 50),
    refund('r', 50),
  ];

  assert.equal(sumEvents(events), 300);
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents subtracts a refund even when no charges are present', () => {
  assert.equal(sumEvents([refund('r', 50)]), -50);
});

test('sumEvents keeps the first refund occurrence when a repeated id changes amount', () => {
  const events = [refund('r', 50), refund('r', 999)];

  assert.equal(sumEvents(events), -50);
});

test('sumEvents dedupes by id across kinds in both directions', () => {
  const events = [
    charge('x', 100),
    refund('x', 40),
    refund('y', 25),
    charge('y', 60),
  ];

  assert.equal(sumEvents(events), 75);
});

test('sumEvents treats every kind other than refund as a charge', () => {
  const events = [
    { id: 'plain', cents: 100 },
    { id: 'charge', kind: 'charge', cents: 25 },
    { id: 'other', kind: 'adjustment', cents: 5 },
  ];

  assert.equal(sumEvents(events), 130);
});

test('sumEvents keeps numeric and string ids distinct across kinds', () => {
  const events = [
    charge(1, 100),
    refund('1', 40),
    refund(1, 999),
  ];

  assert.equal(sumEvents(events), 60);
});

test('sumEvents ignores a zero-cent refund', () => {
  const events = [charge('a', 100), refund('z', 0), refund('z', 500)];

  assert.equal(sumEvents(events), 100);
});

test('sumEvents matches an exact BigInt reference for large amounts and refunds', () => {
  const events = [
    charge('big-1', 2_000_000_000_000_001),
    charge('big-2', 1_000_000_000_000_002),
    refund('big-r', 1_000_000_000_000_000),
    charge('big-1', 999),
    refund('big-r', 999),
  ];

  const expected = Number(
    2_000_000_000_000_001n + 1_000_000_000_000_002n - 1_000_000_000_000_000n,
  );

  assert.ok(Number.isSafeInteger(expected));
  assert.equal(sumEvents(events), expected);
});

test('sumEvents does not mutate input that contains refunds', () => {
  const events = [
    charge('a', 100),
    charge('b', 250),
    charge('a', 100),
    refund('r', 50),
    refund('r', 50),
  ];
  const before = structuredClone(events);

  sumEvents(events);

  assert.deepEqual(events, before);
  assert.equal(events.length, 5);
});
