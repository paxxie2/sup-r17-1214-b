import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { add, sumEvents } from '../src/math.mjs';

const repoFile = (relativePath) => new URL(`../${relativePath}`, import.meta.url);

const sha256 = (relativePath) =>
  createHash('sha256').update(readFileSync(repoFile(relativePath))).digest('hex');

test('add export still works', () => {
  assert.equal(add(2, 3), 5);
  assert.equal(add(-3, 2), -1);
  assert.equal(add(0, 7), 7);
});

test('sumEvents counts the first occurrence of each id only', () => {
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

test('sumEvents counts two separate ids sharing one amount', () => {
  const events = [
    { id: 'first', cents: 500 },
    { id: 'second', cents: 500 },
  ];

  assert.equal(sumEvents(events), 1000);
});

test('sumEvents ignores a changed amount for a repeated id', () => {
  const events = [
    { id: 'order-1', cents: 700 },
    { id: 'order-1', cents: 9000 },
    { id: 'order-2', cents: 300 },
  ];

  assert.equal(sumEvents(events), 1000);
});

test('sumEvents keeps a zero first occurrence authoritative', () => {
  const events = [
    { id: 'free', cents: 0 },
    { id: 'free', cents: 4200 },
    { id: 'paid', cents: 1300 },
  ];

  assert.equal(sumEvents(events), 1300);
});

test('sumEvents matches an exact BigInt reference for a large ledger', () => {
  const events = [];
  for (let index = 0; index < 1000; index += 1) {
    events.push({ id: `event-${index}`, cents: 9007199254740 });
  }
  for (let index = 0; index < 1000; index += 1) {
    events.push({ id: `event-${index}`, cents: 1 });
  }

  // Independent reference: BigInt accumulation of first occurrences only.
  const seen = new Set();
  let expected = 0n;
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    expected += BigInt(event.cents);
  }

  assert.equal(expected, 9007199254740000n);
  assert.equal(sumEvents(events), Number(expected));
});

test('baseline package and CI files are unchanged', () => {
  assert.equal(
    sha256('package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  );
  assert.equal(
    sha256('.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  );
});
