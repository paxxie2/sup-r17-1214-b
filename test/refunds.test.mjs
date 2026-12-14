import assert from 'node:assert/strict';
import test from 'node:test';
import { sumEvents } from '../src/math.mjs';

// Independent exact reference: strict id identity, first occurrence wins,
// refunds subtract their positive cents, and the total is accumulated in
// BigInt so expectations are never derived from the implementation.
const referenceSumEvents = (events) => {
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

test('sumEvents still totals 100 and 250 plus a duplicate of the first event as 350', () => {
  const first = { id: 'evt-1', cents: 100 };
  const events = [first, { id: 'evt-2', cents: 250 }, first, { ...first }];
  assert.equal(sumEvents(events), 350);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('one 50-cent refund plus a duplicate of that refund reduces 350 to 300', () => {
  const refund = { id: 'evt-3', kind: 'refund', cents: 50 };
  const events = [
    { id: 'evt-1', cents: 100 },
    { id: 'evt-2', cents: 250 },
    refund,
    { ...refund },
  ];
  assert.equal(sumEvents(events), 300);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('a later event with the same id but a different kind is ignored', () => {
  const events = [
    { id: 'mixed', kind: 'charge', cents: 100 },
    { id: 'mixed', kind: 'refund', cents: 50 },
  ];
  assert.equal(sumEvents(events), 100);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('first occurrence wins across kinds when the first event is a refund', () => {
  const events = [
    { id: 'mixed-refund', kind: 'refund', cents: 50 },
    { id: 'mixed-refund', kind: 'charge', cents: 50 },
  ];
  assert.equal(sumEvents(events), -50);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('duplicate refunds are ignored even when the amount changes', () => {
  const events = [
    { id: 'refund-a', kind: 'refund', cents: 50 },
    { id: 'refund-a', kind: 'refund', cents: 900 },
    { id: 'charge-b', kind: 'charge', cents: 200 },
  ];
  assert.equal(sumEvents(events), 150);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('only the exact kind value refund subtracts cents', () => {
  const events = [
    { id: 'no-kind', cents: 10 },
    { id: 'charge', kind: 'charge', cents: 20 },
    { id: 'upper', kind: 'REFUND', cents: 30 },
    { id: 'null-kind', kind: null, cents: 40 },
    { id: 'real-refund', kind: 'refund', cents: 5 },
  ];
  assert.equal(sumEvents(events), 95);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('refunds share the first-occurrence id namespace with charges', () => {
  const events = [
    { id: 1, kind: 'refund', cents: 100 },
    { id: '1', kind: 'charge', cents: 100 },
    { id: 1, kind: 'charge', cents: 100 },
    { id: '1', kind: 'refund', cents: 100 },
  ];
  assert.equal(sumEvents(events), 0);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
  assert.equal(typeof sumEvents([]), 'number');
});

test('sumEvents does not mutate refund input', () => {
  const events = [
    { id: 'keep', kind: 'refund', cents: 50 },
    { id: 'keep', kind: 'charge', cents: 500 },
    { id: 'other', kind: 'charge', cents: 250 },
  ];
  const snapshot = structuredClone(events);
  assert.equal(sumEvents(events), 200);
  assert.deepEqual(events, snapshot);
  assert.equal(events.length, snapshot.length);
});

test('sumEvents matches an exact BigInt reference for large mixed totals', () => {
  const chargeCount = 300n;
  const chargeBase = 1000000000n;
  const refundCount = 200n;
  const refundBase = 250000000n;

  const events = [];
  for (let index = 0; index < Number(chargeCount); index += 1) {
    events.push({
      id: `charge-${index}`,
      kind: 'charge',
      cents: Number(chargeBase) + index,
    });
  }
  for (let index = 0; index < Number(refundCount); index += 1) {
    events.push({
      id: `refund-${index}`,
      kind: 'refund',
      cents: Number(refundBase) + index,
    });
  }
  // Later duplicates reuse existing ids with changed amounts and kinds, so
  // the first occurrence must still win.
  for (let index = 0; index < Number(chargeCount); index += 1) {
    events.push({ id: `charge-${index}`, kind: 'refund', cents: 9000000000 });
  }
  for (let index = 0; index < Number(refundCount); index += 1) {
    events.push({ id: `refund-${index}`, kind: 'charge', cents: 9000000000 });
  }

  const expected = referenceSumEvents(events);
  const closedForm =
    chargeCount * chargeBase +
    (chargeCount * (chargeCount - 1n)) / 2n -
    (refundCount * refundBase + (refundCount * (refundCount - 1n)) / 2n);
  assert.equal(expected, closedForm);
  assert.equal(expected <= BigInt(Number.MAX_SAFE_INTEGER), true);
  assert.equal(expected >= -BigInt(Number.MAX_SAFE_INTEGER), true);
  assert.equal(sumEvents(events), Number(expected));
  assert.equal(BigInt(sumEvents(events)), expected);
});
