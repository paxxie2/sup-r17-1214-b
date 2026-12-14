import assert from 'node:assert/strict';
import test from 'node:test';

import { add, sumEvents } from '../src/math.mjs';

// Independent exact reference for the refund-aware sumEvents contract:
// the first occurrence of each id wins across all kinds, and the amount of a
// first occurrence whose kind is 'refund' is subtracted. All arithmetic runs
// in BigInt so no precision is lost, and the implementation is never called
// to derive an expectation.
const referenceSum = (events) => {
  if (events === null || events === undefined) {
    return 0n;
  }

  const seen = new Set();
  let total = 0n;

  for (const event of events) {
    if (seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);

    const cents = BigInt(event.cents);
    total += event.kind === 'refund' ? -cents : cents;
  }

  return total;
};

const payment = (id, cents) => ({ id, cents });
const refund = (id, cents) => ({ id, cents, kind: 'refund' });

test('sumEvents still totals 100 and 250 plus a duplicate of the first event as 350', () => {
  const events = [
    payment(1, 100),
    payment(2, 250),
    payment(1, 100),
  ];

  assert.equal(sumEvents(events), 350);
  assert.equal(referenceSum(events), 350n);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents subtracts one 50-cent refund and its duplicate, yielding 300', () => {
  const events = [
    payment(1, 100),
    payment(2, 250),
    refund(3, 50),
    refund(3, 50),
  ];

  assert.equal(sumEvents(events), 300);
  assert.equal(referenceSum(events), 300n);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents counts a duplicated refund only once even with a changed amount', () => {
  const events = [
    payment(1, 100),
    payment(2, 250),
    refund('r', 50),
    refund('r', 999),
  ];

  assert.equal(sumEvents(events), 300);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents keeps a refund first occurrence when a later duplicate is a payment', () => {
  const events = [
    refund('only', 50),
    payment('only', 500),
  ];

  assert.equal(sumEvents(events), -50);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents keeps a payment first occurrence when a later duplicate is a refund', () => {
  const events = [
    payment('only', 500),
    refund('only', 50),
  ];

  assert.equal(sumEvents(events), 500);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents deduplicates refunds and payments by id across all kinds', () => {
  const events = [
    payment('a', 100),
    refund('b', 30),
    payment('c', 70),
    refund('a', 100),
    payment('b', 30),
    refund('c', 70),
  ];

  // First occurrences only: 100 - 30 + 70.
  assert.equal(referenceSum(events), 100n - 30n + 70n);
  assert.equal(sumEvents(events), 140);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents treats kinds other than refund as additions', () => {
  const events = [
    { id: 1, cents: 100, kind: 'payment' },
    { id: 2, cents: 250, kind: undefined },
    { id: 3, cents: 40, kind: 'REFUND' },
    { id: 4, cents: 10, kind: 'refunded' },
  ];

  assert.equal(referenceSum(events), 100n + 250n + 40n + 10n);
  assert.equal(sumEvents(events), 400);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents keeps a zero-amount first occurrence ahead of a later refund', () => {
  const events = [
    payment('zero', 0),
    refund('zero', 500),
  ];

  assert.equal(sumEvents(events), 0);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents subtracts a zero-amount refund without changing the total', () => {
  const events = [
    payment(1, 100),
    refund(2, 0),
  ];

  assert.equal(sumEvents(events), 100);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents treats numeric and string ids as distinct for refunds too', () => {
  const events = [
    refund(7, 50),
    refund('7', 20),
    refund(7, 50),
  ];

  assert.equal(sumEvents(events), -70);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents returns zero for empty, null and undefined input', () => {
  assert.equal(sumEvents([]), 0);
  assert.equal(sumEvents(null), 0);
  assert.equal(sumEvents(undefined), 0);
  assert.equal(referenceSum([]), 0n);
  assert.equal(referenceSum(null), 0n);
  assert.equal(referenceSum(undefined), 0n);
});

test('sumEvents matches an exact BigInt reference for large refund amounts', () => {
  const events = [
    payment('big-1', 4000000000000001),
    payment('big-2', 3000000000000002),
    payment('big-1', 123456789),
    refund('big-3', 1000000000000000),
    refund('big-3', 999999999),
    payment('big-4', 0),
  ];

  const expected =
    4000000000000001n + 3000000000000002n - 1000000000000000n;

  assert.equal(referenceSum(events), expected);
  assert.equal(sumEvents(events), Number(expected));
});

test('sumEvents does not mutate its input', () => {
  const events = [
    payment(1, 100),
    payment(2, 250),
    refund(3, 50),
    refund(3, 50),
  ];
  const snapshot = structuredClone(events);

  sumEvents(events);

  assert.deepEqual(events, snapshot);
});

test('sumEvents works on frozen input containing refunds', () => {
  const events = Object.freeze([
    Object.freeze({ id: 1, cents: 100 }),
    Object.freeze({ id: 2, cents: 250 }),
    Object.freeze({ id: 3, cents: 50, kind: 'refund' }),
    Object.freeze({ id: 3, cents: 50, kind: 'refund' }),
  ]);

  assert.equal(sumEvents(events), 300);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('the existing add export still works alongside refund support', () => {
  assert.equal(typeof add, 'function');
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
  assert.equal(add(2, 3), 5);
  assert.equal(add(350, -50), 300);
});
