import assert from 'node:assert/strict';
import test from 'node:test';
import { wholeWeeks } from '../src/weeks.mjs';

// Independent exact reference: BigInt division truncates toward zero, which
// equals floor for the nonnegative safe-integer domain of wholeWeeks. No
// expectation below is produced by calling the implementation.
const referenceWholeWeeks = (days) => BigInt(days) / 7n;

const assertMatchesReference = (days) => {
  const expected = referenceWholeWeeks(days);
  const actual = wholeWeeks(days);

  assert.equal(typeof actual, 'number');
  assert.equal(Number.isInteger(actual), true);
  assert.equal(Number.isSafeInteger(actual), true);
  assert.equal(BigInt(actual), expected);
  assert.equal(actual, Number(expected));
  // The reference really is the count of complete weeks: it never exceeds the
  // day count, and one more week would not fit.
  assert.equal(expected * 7n <= BigInt(days), true);
  assert.equal((expected + 1n) * 7n > BigInt(days), true);
};

test('wholeWeeks is exported as a function', () => {
  assert.equal(typeof wholeWeeks, 'function');
});

test('wholeWeeks returns 0, 0, 1 and 3 for 0, 6, 7 and 22 days', () => {
  assert.equal(wholeWeeks(0), 0);
  assert.equal(wholeWeeks(6), 0);
  assert.equal(wholeWeeks(7), 1);
  assert.equal(wholeWeeks(22), 3);

  assert.equal(typeof wholeWeeks(0), 'number');
  assert.equal(typeof wholeWeeks(22), 'number');
});

test('wholeWeeks keeps the ticket inputs consistent with the BigInt reference', () => {
  for (const days of [0, 6, 7, 22]) {
    assertMatchesReference(days);
  }
});

test('wholeWeeks counts whole weeks just below and at each week boundary', () => {
  const table = [
    [0, 0],
    [1, 0],
    [6, 0],
    [7, 1],
    [8, 1],
    [13, 1],
    [14, 2],
    [20, 2],
    [21, 3],
    [22, 3],
    [27, 3],
    [28, 4],
    [48, 6],
    [49, 7],
  ];

  for (const [days, weeks] of table) {
    assert.equal(wholeWeeks(days), weeks);
    assertMatchesReference(days);
  }
});

test('wholeWeeks matches the BigInt reference for every day count in a small range', () => {
  for (let days = 0; days <= 200; days += 1) {
    assertMatchesReference(days);
  }
});

test('wholeWeeks stays exact at the largest safe integer day count', () => {
  const days = Number.MAX_SAFE_INTEGER;
  assert.equal(Number.isSafeInteger(days), true);

  const expected = referenceWholeWeeks(days);
  const remainder = BigInt(days) - expected * 7n;
  assert.equal(remainder >= 0n, true);
  assert.equal(remainder < 7n, true);
  assert.equal(expected * 7n + remainder, BigInt(days));
  assert.equal(expected <= BigInt(Number.MAX_SAFE_INTEGER), true);

  assertMatchesReference(days);
  assert.equal(wholeWeeks(days), Number(expected));
});

test('wholeWeeks stays exact around the week boundary nearest the safe-integer limit', () => {
  const maxDays = BigInt(Number.MAX_SAFE_INTEGER);
  const lastCompleteWeek = (maxDays / 7n) * 7n;
  const boundaryDays = Number(lastCompleteWeek);
  const dayBeforeBoundary = Number(lastCompleteWeek - 1n);

  assert.equal(Number.isSafeInteger(boundaryDays), true);
  assert.equal(Number.isSafeInteger(dayBeforeBoundary), true);
  assert.equal(BigInt(boundaryDays), lastCompleteWeek);
  assert.equal(BigInt(dayBeforeBoundary), lastCompleteWeek - 1n);

  assertMatchesReference(boundaryDays);
  assertMatchesReference(dayBeforeBoundary);
  assert.equal(wholeWeeks(dayBeforeBoundary), wholeWeeks(boundaryDays) - 1);
});
