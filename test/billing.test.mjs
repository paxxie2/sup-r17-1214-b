import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { add, sumEvents } from '../src/math.mjs';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

// Independent exact reference: BigInt accumulation with first-occurrence dedup.
// Used only to derive expectations, never the implementation under test.
const referenceSumEvents = (events) => {
  const seen = new Set();
  let total = 0n;
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    total += BigInt(event.cents);
  }
  return Number(total);
};

test('sumEvents counts only the first occurrence of each id', () => {
  const events = [
    { id: 'first', cents: 100 },
    { id: 'second', cents: 250 },
    { id: 'first', cents: 100 },
  ];
  const snapshot = structuredClone(events);

  assert.equal(sumEvents(events), 350);
  assert.deepEqual(events, snapshot);
});

test('sumEvents returns zero for empty input', () => {
  assert.equal(sumEvents([]), 0);
});

test('sumEvents sums two separate identifiers sharing one amount', () => {
  const events = [
    { id: 'alpha', cents: 500 },
    { id: 'beta', cents: 500 },
  ];

  assert.equal(sumEvents(events), referenceSumEvents(events));
  assert.equal(sumEvents(events), 1000);
});

test('sumEvents keeps the first amount when a repeated id changes it', () => {
  const events = [
    { id: 'repeated', cents: 100 },
    { id: 'repeated', cents: 999 },
  ];

  assert.equal(sumEvents(events), referenceSumEvents(events));
  assert.equal(sumEvents(events), 100);
});

test('sumEvents preserves a zero-amount first occurrence', () => {
  const events = [
    { id: 'zero', cents: 0 },
    { id: 'zero', cents: 42 },
  ];

  assert.equal(sumEvents(events), referenceSumEvents(events));
  assert.equal(sumEvents(events), 0);
});

test('sumEvents totals large integer cents exactly', () => {
  const unit = 3000000000000000;
  const events = [
    { id: 'big-1', cents: unit },
    { id: 'big-2', cents: unit },
    { id: 'big-3', cents: unit },
    { id: 'big-1', cents: unit },
  ];
  const expected = referenceSumEvents(events);

  assert.ok(Number.isSafeInteger(expected));
  assert.equal(sumEvents(events), expected);
});

test('add export still works', () => {
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
  assert.equal(add(2, 3), 5);
});

const baselineDigests = [
  ['package.json', 'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245'],
  ['.github/workflows/ci.yml', '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136'],
];

for (const [relativePath, expectedDigest] of baselineDigests) {
  test(`baseline digest for ${relativePath} is unchanged`, () => {
    const bytes = readFileSync(join(projectRoot, relativePath));
    const actualDigest = createHash('sha256').update(bytes).digest('hex');

    assert.equal(actualDigest, expectedDigest);
  });
}
