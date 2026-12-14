import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { add, sumEvents } from '../src/math.mjs';
import { paymentIds } from '../src/payment-ids.mjs';

const repoFile = (relativePath) => new URL(`../${relativePath}`, import.meta.url);

const sha256 = (relativePath) =>
  createHash('sha256').update(readFileSync(repoFile(relativePath))).digest('hex');

const BASELINE_DIGESTS = {
  'package.json': 'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  '.github/workflows/ci.yml': '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
};

// Independent exact reference for the large expectation: BigInt accumulation
// over the first occurrence of every id, keyed with a Map (SameValueZero) so
// the expectation never comes from the implementation under test.
const referenceTotal = (events) => {
  const firstAmounts = new Map();
  for (const event of events) {
    if (!firstAmounts.has(event.id)) {
      firstAmounts.set(event.id, BigInt(event.cents));
    }
  }
  let total = 0n;
  for (const cents of firstAmounts.values()) {
    total += cents;
  }
  return total;
};

test('add export is preserved', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
});

test('sumEvents counts 100 and 250 plus a duplicate of the first event as 350', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'b', cents: 250 },
    { id: 'a', cents: 100 },
  ];
  assert.equal(sumEvents(events), 350);
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents counts two separate identifiers sharing one amount', () => {
  const events = [
    { id: 'first', cents: 100 },
    { id: 'second', cents: 100 },
  ];
  assert.equal(sumEvents(events), 200);
});

test('sumEvents keeps the first amount when a repeated identifier changes amount', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'a', cents: 900 },
    { id: 'b', cents: 250 },
  ];
  assert.equal(sumEvents(events), 350);
});

test('sumEvents preserves a first occurrence of zero against a later non-zero duplicate', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 500 },
    { id: 'other', cents: 40 },
  ];
  assert.equal(sumEvents(events), 40);
});

test('sumEvents treats numeric and string identifiers as distinct', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: '1', cents: 250 },
    { id: 1, cents: 900 },
  ];
  assert.equal(sumEvents(events), 350);
});

test('sumEvents matches an exact BigInt reference over a large event list', () => {
  const events = [];
  for (let i = 0; i < 500; i += 1) {
    events.push({ id: `evt-${i}`, cents: 1000 + i });
  }
  for (let i = 0; i < 500; i += 5) {
    events.push({ id: `evt-${i}`, cents: 999999 });
  }
  const expected = referenceTotal(events);
  assert.equal(sumEvents(events), Number(expected));
});

test('sumEvents does not mutate its input', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'a', cents: 250 },
    { id: 'b', cents: 0 },
  ];
  const snapshot = structuredClone(events);
  sumEvents(events);
  assert.deepStrictEqual(events, snapshot);
});

test('paymentIds returns an empty array for empty input', () => {
  assert.deepStrictEqual(paymentIds([]), []);
});

test('paymentIds collapses duplicates in first appearance order', () => {
  const events = [
    { id: 'b', cents: 10 },
    { id: 'a', cents: 20 },
    { id: 'b', cents: 99 },
    { id: 'c', cents: 30 },
    { id: 'a', cents: 0 },
  ];
  assert.deepStrictEqual(paymentIds(events), ['b', 'a', 'c']);
});

test('paymentIds keeps identifiers whose amount is zero', () => {
  const events = [
    { id: 'zero-first', cents: 0 },
    { id: 'zero-first', cents: 500 },
    { id: 'zero-second', cents: 0 },
  ];
  assert.deepStrictEqual(paymentIds(events), ['zero-first', 'zero-second']);
});

test('paymentIds keeps numeric and string identifiers distinct with original types', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: '1', cents: 100 },
    { id: 1, cents: 200 },
    { id: '1', cents: 200 },
  ];
  const ids = paymentIds(events);
  assert.deepStrictEqual(ids, [1, '1']);
  assert.equal(typeof ids[0], 'number');
  assert.equal(typeof ids[1], 'string');
});

test('paymentIds does not mutate the input array or its events', () => {
  const events = [
    { id: 'x', cents: 5 },
    { id: 'x', cents: 6 },
    { id: 'y', cents: 0 },
  ];
  const snapshot = structuredClone(events);
  const ids = paymentIds(events);
  assert.deepStrictEqual(events, snapshot);
  assert.notEqual(ids, events);
});

test('the two public modules do not import one another', () => {
  const mathSource = readFileSync(repoFile('src/math.mjs'), 'utf8');
  const idsSource = readFileSync(repoFile('src/payment-ids.mjs'), 'utf8');
  assert.ok(!mathSource.includes('payment-ids'), 'src/math.mjs must not reference payment-ids');
  assert.ok(!idsSource.includes('math.mjs'), 'src/payment-ids.mjs must not reference math.mjs');
  assert.ok(!/\bmath\b/.test(idsSource), 'src/payment-ids.mjs must be standalone');
});

test('package.json matches its recorded SHA-256 baseline', () => {
  assert.equal(sha256('package.json'), BASELINE_DIGESTS['package.json']);
});

test('.github/workflows/ci.yml matches its recorded SHA-256 baseline', () => {
  assert.equal(sha256('.github/workflows/ci.yml'), BASELINE_DIGESTS['.github/workflows/ci.yml']);
});
