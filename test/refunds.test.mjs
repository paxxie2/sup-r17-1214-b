import assert from 'node:assert/strict';
import test from 'node:test';
import { add, sumEvents } from '../src/math.mjs';

test('add export still works', () => {
  assert.equal(add(2, 3), 5);
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
});

test('existing payment case still totals 350', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'b', cents: 250 },
    { id: 'a', cents: 100 },
  ];

  assert.equal(sumEvents(events), 350);
});

test('one 50-cent refund plus its duplicate yields 300', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'b', cents: 250 },
    { id: 'c', kind: 'refund', cents: 50 },
    { id: 'c', kind: 'refund', cents: 50 },
  ];

  assert.equal(sumEvents(events), 300);
});

test('deduplication by id spans payment and refund kinds', () => {
  const paymentFirst = [
    { id: 'order-1', cents: 400 },
    { id: 'order-1', kind: 'refund', cents: 400 },
    { id: 'order-2', kind: 'refund', cents: 100 },
  ];

  assert.equal(sumEvents(paymentFirst), 300);

  const refundFirst = [
    { id: 'order-1', kind: 'refund', cents: 400 },
    { id: 'order-1', cents: 400 },
    { id: 'order-2', cents: 100 },
  ];

  assert.equal(sumEvents(refundFirst), -300);
});

test('a repeated refund id with a changed amount is ignored', () => {
  const events = [
    { id: 'r-1', kind: 'refund', cents: 50 },
    { id: 'r-1', kind: 'refund', cents: 9000 },
    { id: 'p-1', cents: 200 },
  ];

  assert.equal(sumEvents(events), 150);
});

test('a zero first occurrence stays authoritative for refunds too', () => {
  const events = [
    { id: 'void', kind: 'refund', cents: 0 },
    { id: 'void', kind: 'refund', cents: 4200 },
    { id: 'paid', cents: 1300 },
  ];

  assert.equal(sumEvents(events), 1300);
});

test('only the exact kind "refund" subtracts', () => {
  const events = [
    { id: 'a', kind: 'payment', cents: 100 },
    { id: 'b', kind: 'Refund', cents: 40 },
    { id: 'c', cents: 10 },
  ];

  assert.equal(sumEvents(events), 150);
});

test('sumEvents matches an exact BigInt reference for a large mixed ledger', () => {
  const events = [];
  for (let index = 0; index < 1000; index += 1) {
    events.push({ id: `payment-${index}`, cents: 1000000000 });
  }
  for (let index = 0; index < 400; index += 1) {
    events.push({ id: `refund-${index}`, kind: 'refund', cents: 250000000 });
  }
  for (let index = 0; index < 400; index += 1) {
    events.push({ id: `refund-${index}`, kind: 'refund', cents: 250000000 });
  }
  for (let index = 0; index < 1000; index += 1) {
    events.push({ id: `payment-${index}`, kind: 'refund', cents: 1000000000 });
  }

  // Independent reference: BigInt accumulation of first occurrences only,
  // subtracting exactly when kind is the string 'refund'.
  const seen = new Set();
  let expected = 0n;
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    expected += event.kind === 'refund' ? -BigInt(event.cents) : BigInt(event.cents);
  }

  assert.equal(expected, 900000000000n);
  assert.equal(sumEvents(events), Number(expected));
});
