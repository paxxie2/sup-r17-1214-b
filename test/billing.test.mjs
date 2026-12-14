import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { add, sumEvents } from '../src/math.mjs';
import { paymentIds } from '../src/payment-ids.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const readRepoText = (relativePath) =>
  readFileSync(path.join(repoRoot, relativePath), 'utf8');

const readRepoBytes = (relativePath) => readFileSync(path.join(repoRoot, relativePath));

const sha256Hex = (relativePath) =>
  createHash('sha256').update(readRepoBytes(relativePath)).digest('hex');

const BASELINE_DIGESTS = Object.freeze({
  'package.json':
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  '.github/workflows/ci.yml':
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  'test/math.test.mjs':
    '4835b5f3e3e2fc168c6c0f5f2b0332f836f96ea1591fe08787876fc3f753ba87',
});

const HEX_64 = /^[0-9a-f]{64}$/;

test('existing add export still works', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
});

test('sumEvents counts only the first occurrence of each id', () => {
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

test('sumEvents counts two separate ids that share one amount', () => {
  const events = [
    { id: 'first', cents: 175 },
    { id: 'second', cents: 175 },
  ];

  assert.equal(sumEvents(events), 350);
});

test('sumEvents keeps the first amount when a repeated id changes amount', () => {
  const events = [
    { id: 'repeat', cents: 100 },
    { id: 'other', cents: 250 },
    { id: 'repeat', cents: 999 },
  ];

  assert.equal(sumEvents(events), 350);
});

test('sumEvents preserves the first occurrence even when its amount is zero', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 500 },
  ];

  assert.equal(sumEvents(events), 0);
});

test('sumEvents treats numeric and string ids as distinct', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: '1', cents: 250 },
    { id: 1, cents: 999 },
    { id: '1', cents: 999 },
  ];

  assert.equal(sumEvents(events), 350);
});

test('sumEvents does not mutate its input', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'b', cents: 250 },
    { id: 'a', cents: 100 },
  ];
  const before = structuredClone(events);

  sumEvents(events);

  assert.deepEqual(events, before);
  assert.equal(events.length, 3);
});

test('sumEvents matches an exact BigInt reference for large amounts', () => {
  const events = [
    { id: 'big-1', cents: 2_000_000_000_000_001 },
    { id: 'big-2', cents: 1_000_000_000_000_002 },
    { id: 'big-1', cents: 999 },
  ];

  const expected = Number(2_000_000_000_000_001n + 1_000_000_000_000_002n);

  assert.ok(Number.isSafeInteger(expected));
  assert.equal(sumEvents(events), expected);
});

test('paymentIds returns an empty array for empty input', () => {
  assert.deepEqual(paymentIds([]), []);
});

test('paymentIds collapses duplicates in first appearance order', () => {
  const events = [
    { id: 'b', cents: 100 },
    { id: 'a', cents: 250 },
    { id: 'b', cents: 999 },
    { id: 'c', cents: 1 },
    { id: 'a', cents: 2 },
  ];

  assert.deepEqual(paymentIds(events), ['b', 'a', 'c']);
});

test('paymentIds reports ids whose amount is zero', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 500 },
    { id: 'paid', cents: 100 },
  ];

  assert.deepEqual(paymentIds(events), ['zero', 'paid']);
});

test('paymentIds keeps numeric and string ids distinct with original types', () => {
  const events = [
    { id: 1, cents: 100 },
    { id: '1', cents: 250 },
    { id: 1, cents: 999 },
  ];

  const ids = paymentIds(events);

  assert.deepEqual(ids, [1, '1']);
  assert.equal(typeof ids[0], 'number');
  assert.equal(typeof ids[1], 'string');
});

test('paymentIds does not mutate its input and returns a new array', () => {
  const events = [
    { id: 'a', cents: 100 },
    { id: 'a', cents: 100 },
    { id: 'b', cents: 250 },
  ];
  const before = structuredClone(events);

  const ids = paymentIds(events);

  assert.deepEqual(events, before);
  assert.notEqual(ids, events);
  assert.equal(events.length, 3);
});

test('public modules are independent of each other', () => {
  const mathSource = readRepoText('src/math.mjs');
  const paymentIdsSource = readRepoText('src/payment-ids.mjs');

  assert.match(mathSource, /export\s+(const|function)\s+sumEvents\b/);
  assert.match(paymentIdsSource, /export\s+(const|function)\s+paymentIds\b/);

  assert.doesNotMatch(mathSource, /payment-ids/);
  assert.doesNotMatch(mathSource, /paymentIds/);
  assert.doesNotMatch(paymentIdsSource, /math\.mjs/);
  assert.doesNotMatch(paymentIdsSource, /sumEvents/);
  assert.doesNotMatch(paymentIdsSource, /\bimport\b/);
});

test('baseline package, CI and existing test digests are unchanged', () => {
  for (const [relativePath, expectedDigest] of Object.entries(BASELINE_DIGESTS)) {
    assert.equal(
      expectedDigest.length,
      64,
      `${relativePath} baseline digest must be 64 characters`,
    );
    assert.match(expectedDigest, HEX_64, `${relativePath} baseline digest must be lowercase hex`);

    const actualDigest = sha256Hex(relativePath);

    assert.equal(actualDigest.length, 64, `${relativePath} computed digest must be 64 characters`);
    assert.match(actualDigest, HEX_64, `${relativePath} computed digest must be lowercase hex`);
    assert.equal(actualDigest, expectedDigest, `${relativePath} digest changed`);
  }
});
