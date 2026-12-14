import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { add, sumEvents } from '../src/math.mjs';
import { paymentIds } from '../src/payment-ids.mjs';

const repoFile = (relativePath) => new URL(`../${relativePath}`, import.meta.url);

const readRepoText = (relativePath) => readFileSync(repoFile(relativePath), 'utf8');

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

// Independent exact reference for sumEvents semantics: first occurrence of each
// strictly-equal id wins, amounts accumulated as BigInt so no precision is lost.
const referenceSum = (events) => {
  const seen = new Set();
  let total = 0n;
  for (const event of events) {
    if (seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);
    total += BigInt(event.cents);
  }
  return total;
};

// Independent exact reference for paymentIds semantics: distinct ids in first
// appearance order, original types preserved.
const referenceIds = (events) => {
  const seen = new Set();
  for (const event of events) {
    seen.add(event.id);
  }
  return Array.from(seen);
};

test('add export is preserved', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
  assert.equal(add(2, 3), 5);
});

test('sumEvents counts 100 and 250 plus a duplicate of the first event as 350', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: 2, cents: 250 },
    { id: 1, cents: 100 },
  ];
  assert.equal(sumEvents(events), 350);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents counts two separate identifiers sharing one amount', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'b', cents: 100 },
  ];
  assert.equal(sumEvents(events), 200);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents ignores a changed amount on a repeated identifier', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: 1, cents: 999 },
  ];
  assert.equal(sumEvents(events), 100);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents keeps the first occurrence even when its amount is zero', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 500 },
  ];
  assert.equal(sumEvents(events), 0);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents treats numeric and string identifiers as distinct', () => {
  const events = [
    { id: 7, cents: 100 },
    { id: '7', cents: 250 },
  ];
  assert.equal(sumEvents(events), 350);
  assert.equal(sumEvents(events), Number(referenceSum(events)));
});

test('sumEvents matches an exact BigInt reference for large integer cents', () => {
  const events = [
    { id: 'big-1', cents: 4000000000000001 },
    { id: 'big-2', cents: 3000000000000002 },
    { id: 'big-1', cents: 123456789 },
    { id: 'big-3', cents: 0 },
    { id: 'big-3', cents: 999999999 },
  ];
  const expected = referenceSum(events);
  assert.equal(expected, 7000000000000003n);
  assert.equal(sumEvents(events), Number(expected));
});

test('sumEvents does not mutate its input', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: 1, cents: 250 },
    { id: 2, cents: 250 },
  ];
  const snapshot = structuredClone(events);
  sumEvents(events);
  assert.deepEqual(events, snapshot);
});

test('paymentIds returns an empty array for empty input', () => {
  const result = paymentIds([]);
  assert.deepEqual(result, []);
  assert.ok(Array.isArray(result));
});

test('paymentIds collapses duplicates in first appearance order', () => {
  const events = [
    { id: 'b', cents: 100 },
    { id: 'a', cents: 100 },
    { id: 'b', cents: 999 },
    { id: 'c', cents: 0 },
  ];
  assert.deepEqual(paymentIds(events), ['b', 'a', 'c']);
  assert.deepEqual(paymentIds(events), referenceIds(events));
});

test('paymentIds retains ids whose amounts are zero', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 500 },
    { id: 'other', cents: 0 },
  ];
  assert.deepEqual(paymentIds(events), ['zero', 'other']);
});

test('paymentIds keeps numeric and string identifiers distinct with original types', () => {
  const events = [
    { id: 7, cents: 100 },
    { id: '7', cents: 250 },
    { id: 7, cents: 300 },
  ];
  const result = paymentIds(events);
  assert.deepEqual(result, [7, '7']);
  assert.equal(result.length, 2);
  assert.equal(typeof result[0], 'number');
  assert.equal(typeof result[1], 'string');
  assert.deepEqual(result, referenceIds(events));
});

test('paymentIds returns a new array and does not mutate its input', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: 1, cents: 100 },
    { id: 2, cents: 250 },
  ];
  const snapshot = structuredClone(events);
  const result = paymentIds(events);
  assert.notEqual(result, events);
  assert.deepEqual(events, snapshot);
  assert.deepEqual(result, [1, 2]);
});

test('paymentIds works on frozen input', () => {
  const events = Object.freeze([
    Object.freeze({ id: 'x', cents: 0 }),
    Object.freeze({ id: 'x', cents: 10 }),
    Object.freeze({ id: 'y', cents: 20 }),
  ]);
  assert.deepEqual(paymentIds(events), ['x', 'y']);
});

test('the two public modules do not import one another', () => {
  const mathSource = readRepoText('src/math.mjs');
  const paymentIdsSource = readRepoText('src/payment-ids.mjs');

  assert.doesNotMatch(mathSource, /payment-ids/);
  assert.doesNotMatch(paymentIdsSource, /math/);
  assert.doesNotMatch(paymentIdsSource, /\bimport\b[^;]*from\s*['"][^'"]*math[^'"]*['"]/);
  assert.doesNotMatch(mathSource, /\bimport\b[^;]*from\s*['"][^'"]*payment-ids[^'"]*['"]/);

  assert.equal(typeof sumEvents, 'function');
  assert.equal(typeof paymentIds, 'function');
});

test('baseline package and CI files match their original SHA-256 digests', () => {
  const expectedDigests = {
    'package.json': 'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
    '.github/workflows/ci.yml': '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  };

  for (const [relativePath, expected] of Object.entries(expectedDigests)) {
    const actual = sha256(readFileSync(repoFile(relativePath)));
    assert.equal(actual, expected, `${relativePath} SHA-256 digest changed`);
  }
});
