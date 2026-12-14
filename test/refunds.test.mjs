import assert from 'node:assert/strict';
import test from 'node:test';

import { sumEvents } from '../src/math.mjs';

// Independent exact reference: BigInt accumulation over the first occurrence
// of every id, keyed with a Map (SameValueZero) and signed by kind, so no
// expectation in this file is derived from the implementation under test.
const referenceTotal = (events) => {
  const firstEvents = new Map();
  for (const event of events) {
    if (!firstEvents.has(event.id)) {
      firstEvents.set(event.id, event);
    }
  }
  let total = 0n;
  for (const event of firstEvents.values()) {
    const cents = BigInt(event.cents);
    total += event.kind === 'refund' ? -cents : cents;
  }
  return total;
};

const baselineEvents = () => [
  { id: 'a', cents: 100 },
  { id: 'b', cents: 250 },
  { id: 'a', cents: 100 },
];

test('sumEvents still totals 350 for 100, 250 and a duplicate of the first event', () => {
  assert.equal(sumEvents(baselineEvents()), 350);
});

test('sumEvents subtracts one 50-cent refund and ignores its duplicate, totalling 300', () => {
  const events = [
    ...baselineEvents(),
    { id: 'refund-1', kind: 'refund', cents: 50 },
    { id: 'refund-1', kind: 'refund', cents: 50 },
  ];
  assert.equal(sumEvents(events), 300);
});

test('sumEvents keeps a charge when a later duplicate of the same id is a refund', () => {
  const events = [
    { id: 'p', kind: 'charge', cents: 500 },
    { id: 'p', kind: 'refund', cents: 500 },
  ];
  assert.equal(sumEvents(events), 500);
});

test('sumEvents keeps a refund when a later duplicate of the same id is a charge', () => {
  const events = [
    { id: 'q', kind: 'refund', cents: 200 },
    { id: 'q', kind: 'charge', cents: 200 },
  ];
  assert.equal(sumEvents(events), -200);
});

test('sumEvents treats only the exact kind "refund" as a subtraction', () => {
  const events = [
    { id: 'k1', kind: 'Refund', cents: 10 },
    { id: 'k2', kind: 'REFUND', cents: 20 },
    { id: 'k3', kind: 'charge', cents: 30 },
    { id: 'k4', cents: 40 },
  ];
  assert.equal(sumEvents(events), 100);
});

test('sumEvents preserves a first occurrence of zero against a later non-zero duplicate', () => {
  const events = [
    { id: 'zero', kind: 'refund', cents: 0 },
    { id: 'zero', kind: 'charge', cents: 500 },
    { id: 'other', kind: 'charge', cents: 75 },
  ];
  assert.equal(sumEvents(events), 75);
});

test('sumEvents keeps numeric and string identifiers distinct across kinds', () => {
  const events = [
    { id: 1, kind: 'refund', cents: 100 },
    { id: '1', kind: 'charge', cents: 100 },
    { id: 1, kind: 'charge', cents: 900 },
    { id: '1', kind: 'refund', cents: 900 },
  ];
  assert.equal(sumEvents(events), 0);
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents does not mutate its input when refunds are present', () => {
  const events = [
    { id: 'a', kind: 'charge', cents: 100 },
    { id: 'a', kind: 'refund', cents: 100 },
    { id: 'b', kind: 'refund', cents: 250 },
    { id: 'b', kind: 'refund', cents: 250 },
  ];
  const snapshot = structuredClone(events);
  sumEvents(events);
  assert.deepStrictEqual(events, snapshot);
});

test('the BigInt reference reproduces the documented 350 and 300 totals', () => {
  assert.equal(referenceTotal(baselineEvents()), 350n);
  assert.equal(
    referenceTotal([
      ...baselineEvents(),
      { id: 'refund-1', kind: 'refund', cents: 50 },
      { id: 'refund-1', kind: 'refund', cents: 50 },
    ]),
    300n,
  );
});

test('sumEvents matches an exact BigInt reference over a large mixed event list', () => {
  const events = [];
  for (let i = 0; i < 400; i += 1) {
    events.push({
      id: `evt-${i}`,
      kind: i % 4 === 0 ? 'refund' : 'charge',
      cents: 1000 + i,
    });
  }
  for (let i = 0; i < 400; i += 7) {
    events.push({ id: `evt-${i}`, kind: 'refund', cents: 999999 });
  }
  const expected = referenceTotal(events);
  assert.equal(sumEvents(events), Number(expected));
});
