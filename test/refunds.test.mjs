import assert from 'node:assert/strict';
import test from 'node:test';
import { add, sumEvents } from '../src/math.mjs';

// Independent exact reference: BigInt accumulation with first-occurrence
// deduplication by id across every kind; an event whose kind is "refund"
// subtracts its positive integer cents, every other event adds them.
// Used only to derive expectations, never the implementation under test.
const referenceSumEvents = (events) => {
  const seen = new Set();
  let total = 0n;
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    const cents = BigInt(event.cents);
    total += event.kind === 'refund' ? -cents : cents;
  }
  return total;
};

const baseEvents = () => [
  { id: 'first', cents: 100 },
  { id: 'second', cents: 250 },
  { id: 'first', cents: 100 },
];

test('sumEvents still totals 350 for charges plus a duplicate of the first event', () => {
  assert.equal(sumEvents(baseEvents()), 350);
});

test('sumEvents subtracts a refund once and ignores its duplicate', () => {
  const events = [
    ...baseEvents(),
    { id: 'refund-1', kind: 'refund', cents: 50 },
    { id: 'refund-1', kind: 'refund', cents: 50 },
  ];
  const snapshot = structuredClone(events);

  assert.equal(sumEvents(events), 300);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
  assert.deepEqual(events, snapshot);
});

test('sumEvents keeps a charge when the same id later appears as a refund', () => {
  const events = [
    { id: 'mixed', kind: 'charge', cents: 400 },
    { id: 'mixed', kind: 'refund', cents: 400 },
  ];

  assert.equal(sumEvents(events), 400);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents keeps a refund when the same id later appears as a charge', () => {
  const events = [
    { id: 'mixed', kind: 'refund', cents: 400 },
    { id: 'mixed', kind: 'charge', cents: 400 },
  ];

  assert.equal(sumEvents(events), -400);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents returns a negative total for a refund-only list', () => {
  const events = [
    { id: 'refund-a', kind: 'refund', cents: 120 },
    { id: 'refund-b', kind: 'refund', cents: 80 },
    { id: 'refund-a', kind: 'refund', cents: 120 },
  ];

  assert.equal(sumEvents(events), -200);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents treats events without kind or with another kind as charges', () => {
  const events = [
    { id: 'plain', cents: 100 },
    { id: 'labelled', kind: 'charge', cents: 250 },
  ];

  assert.equal(sumEvents(events), 350);
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents totals large integer cents exactly across charges and refunds', () => {
  const events = [
    { id: 'big-charge-1', cents: 4000000000000000 },
    { id: 'big-charge-2', cents: 2000000000000000 },
    { id: 'big-refund-1', kind: 'refund', cents: 500000000000000 },
    { id: 'big-charge-1', cents: 4000000000000000 },
    { id: 'big-refund-1', kind: 'refund', cents: 500000000000000 },
  ];
  const exact = referenceSumEvents(events);
  const expected = Number(exact);

  assert.ok(Number.isSafeInteger(expected));
  assert.equal(sumEvents(events), expected);
  assert.equal(BigInt(sumEvents(events)), exact);
});

test('add export still works', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
  assert.equal(add(2, 3), 5);
});
