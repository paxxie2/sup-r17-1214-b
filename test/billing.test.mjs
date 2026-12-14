import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { add, sumEvents } from '../src/math.mjs';
import { paymentIds } from '../src/payment-ids.mjs';

const repoFile = (relativePath) => new URL(`../${relativePath}`, import.meta.url);
const readRepoFile = (relativePath) => readFileSync(repoFile(relativePath));
const readRepoText = (relativePath) =>
  readFileSync(repoFile(relativePath), 'utf8');
const sha256Hex = (buffer) =>
  createHash('sha256').update(buffer).digest('hex');

// Independent exact reference: strict id identity, first occurrence wins,
// BigInt total so large expectations are never derived from the implementation.
const referenceSumEvents = (events) => {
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

const importsModule = (source, moduleFile) =>
  source
    .split('\n')
    .some((line) => /import|require/.test(line) && line.includes(moduleFile));

const declaresExport = (source, name) =>
  source
    .split('\n')
    .some((line) => line.includes('export') && line.includes(name));

test('add export still works', () => {
  assert.equal(typeof add, 'function');
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
  assert.equal(add(100, 250), 350);
});

test('sumEvents counts 100 and 250 plus a duplicate of the first event as 350', () => {
  const first = { id: 'evt-1', cents: 100 };
  const events = [first, { id: 'evt-2', cents: 250 }, first, { ...first }];
  assert.equal(sumEvents(events), 350);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
  assert.equal(typeof sumEvents([]), 'number');
});

test('sumEvents counts two separate ids that share one amount', () => {
  const events = [
    { id: 'shared-a', cents: 500 },
    { id: 'shared-b', cents: 500 },
  ];
  assert.equal(sumEvents(events), 1000);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents ignores a repeated id carrying a changed amount', () => {
  const events = [
    { id: 'repeat', cents: 700 },
    { id: 'repeat', cents: 9000 },
    { id: 'other', cents: 300 },
    { id: 'repeat', cents: -700 },
  ];
  assert.equal(sumEvents(events), 1000);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents preserves the first occurrence when its amount is zero', () => {
  assert.equal(
    sumEvents([
      { id: 'zero-first', cents: 0 },
      { id: 'zero-first', cents: 999 },
      { id: 'later', cents: 42 },
    ]),
    42,
  );
  assert.equal(sumEvents([{ id: 'only-zero', cents: 0 }]), 0);
  assert.equal(
    sumEvents([
      { id: 'only-zero', cents: 0 },
      { id: 'only-zero', cents: 1 },
    ]),
    0,
  );
});

test('sumEvents treats numeric and string ids as distinct', () => {
  const events = [
    { id: 1, cents: 10 },
    { id: '1', cents: 20 },
    { id: 1, cents: 30 },
  ];
  assert.equal(sumEvents(events), 30);
  assert.equal(BigInt(sumEvents(events)), referenceSumEvents(events));
});

test('sumEvents matches an exact BigInt reference for large cent totals', () => {
  const uniqueCount = 400n;
  const baseCents = 1000000000n;
  const duplicateCents = 9000000000000n;
  const events = [];
  for (let index = 0; index < Number(uniqueCount); index += 1) {
    events.push({ id: `large-${index}`, cents: Number(baseCents) + index });
  }
  for (let index = 0; index < Number(uniqueCount); index += 1) {
    events.push({ id: `large-${index}`, cents: Number(duplicateCents) });
  }

  const expected = referenceSumEvents(events);
  const closedForm =
    uniqueCount * baseCents + (uniqueCount * (uniqueCount - 1n)) / 2n;
  assert.equal(expected, closedForm);
  assert.equal(expected <= BigInt(Number.MAX_SAFE_INTEGER), true);
  assert.equal(sumEvents(events), Number(expected));
  assert.equal(BigInt(sumEvents(events)), expected);
});

test('paymentIds returns an empty array for empty input', () => {
  const events = [];
  const result = paymentIds(events);
  assert.equal(Array.isArray(result), true);
  assert.equal(result.length, 0);
  assert.deepEqual(result, []);
  assert.notEqual(result, events);
});

test('paymentIds collapses duplicates into first appearance order', () => {
  const events = [
    { id: 'c', cents: 1 },
    { id: 'a', cents: 2 },
    { id: 'c', cents: 3 },
    { id: 'b', cents: 4 },
    { id: 'a', cents: 5 },
  ];
  assert.deepEqual(paymentIds(events), ['c', 'a', 'b']);
});

test('paymentIds keeps ids whose amount is zero', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 100 },
    { id: 'paid', cents: 100 },
  ];
  assert.deepEqual(paymentIds(events), ['zero', 'paid']);
});

test('paymentIds keeps numeric and string ids distinct with original types', () => {
  const events = [
    { id: 1, cents: 0 },
    { id: '1', cents: 0 },
    { id: 1, cents: 500 },
  ];
  const result = paymentIds(events);
  assert.deepEqual(result, [1, '1']);
  assert.equal(result.length, 2);
  assert.equal(typeof result[0], 'number');
  assert.equal(typeof result[1], 'string');
  assert.equal(Object.is(result[0], 1), true);
  assert.equal(Object.is(result[1], '1'), true);
});

test('paymentIds does not mutate the input array or its events', () => {
  const events = [
    { id: 'a', cents: 0 },
    { id: 1, cents: 250 },
    { id: 'a', cents: 999 },
    { id: 1, cents: -5 },
  ];
  const snapshot = structuredClone(events);
  const result = paymentIds(events);
  assert.deepEqual(result, ['a', 1]);
  assert.deepEqual(events, snapshot);
  assert.equal(events.length, snapshot.length);
  assert.notEqual(result, events);
  assert.equal(result.includes(events[0]), false);
});

const EXPECTED_DIGESTS = {
  'package.json':
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  '.github/workflows/ci.yml':
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  'test/math.test.mjs':
    '4835b5f3e3e2fc168c6c0f5f2b0332f836f96ea1591fe08787876fc3f753ba87',
};

for (const [relativePath, expectedDigest] of Object.entries(EXPECTED_DIGESTS)) {
  test(`baseline SHA-256 digest is unchanged for ${relativePath}`, () => {
    assert.equal(expectedDigest.length, 64);
    assert.match(expectedDigest, /^[0-9a-f]{64}$/);
    const actualDigest = sha256Hex(readRepoFile(relativePath));
    assert.equal(actualDigest.length, 64);
    assert.equal(actualDigest, expectedDigest);
  });
}

test('public modules stay independently usable', async () => {
  const mathSource = readRepoText('src/math.mjs');
  const idsSource = readRepoText('src/payment-ids.mjs');

  assert.equal(importsModule(mathSource, 'payment-ids.mjs'), false);
  assert.equal(importsModule(idsSource, 'math.mjs'), false);
  assert.equal(declaresExport(mathSource, 'sumEvents'), true);
  assert.equal(declaresExport(idsSource, 'sumEvents'), false);
  assert.equal(declaresExport(idsSource, 'paymentIds'), true);
  assert.equal(declaresExport(mathSource, 'paymentIds'), false);

  const mathModule = await import('../src/math.mjs');
  const idsModule = await import('../src/payment-ids.mjs');
  assert.equal(typeof mathModule.sumEvents, 'function');
  assert.equal(typeof mathModule.add, 'function');
  assert.equal(typeof idsModule.paymentIds, 'function');
  assert.equal('paymentIds' in mathModule, false);
  assert.equal('sumEvents' in idsModule, false);
  assert.equal(mathModule.sumEvents([{ id: 'solo', cents: 5 }]), 5);
  assert.deepEqual(idsModule.paymentIds([{ id: 'solo', cents: 5 }]), ['solo']);
});
