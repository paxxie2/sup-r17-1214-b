import assert from 'node:assert/strict';
import test from 'node:test';
import { wholeDays } from '../src/days.mjs';

// Independent exact reference: floor division of the hour count by 24 done
// in BigInt, so no expectation in this file is derived from the
// implementation under test.
const referenceWholeDays = (hours) => BigInt(hours) / 24n;

test('wholeDays is exported as a callable function', () => {
  assert.equal(typeof wholeDays, 'function');
});

test('wholeDays returns 0, 0, 1, 2 for 0, 23, 24, 49 hours', () => {
  assert.equal(wholeDays(0), 0);
  assert.equal(wholeDays(23), 0);
  assert.equal(wholeDays(24), 1);
  assert.equal(wholeDays(49), 2);
});

test('wholeDays floors the hour count around every 24-hour boundary', () => {
  const cases = [
    0, 1, 22, 23, 24, 25, 46, 47, 48, 49, 70, 71, 72, 73, 96, 240, 241,
  ];
  for (const hours of cases) {
    assert.equal(
      wholeDays(hours),
      Number(referenceWholeDays(hours)),
      `hours=${hours}`,
    );
  }
});

test('wholeDays matches the exact BigInt reference across a contiguous range', () => {
  for (let hours = 0; hours <= 1000; hours += 1) {
    assert.equal(
      wholeDays(hours),
      Number(referenceWholeDays(hours)),
      `hours=${hours}`,
    );
  }
});

test('wholeDays result is always a nonnegative safe integer', () => {
  const cases = [0, 23, 24, 49, 1000, Number.MAX_SAFE_INTEGER];
  for (const hours of cases) {
    const result = wholeDays(hours);
    assert.equal(typeof result, 'number', `hours=${hours}`);
    assert.equal(Number.isInteger(result), true, `hours=${hours}`);
    assert.equal(Number.isSafeInteger(result), true, `hours=${hours}`);
    assert.equal(result >= 0, true, `hours=${hours}`);
    assert.equal(result <= hours, true, `hours=${hours}`);
  }
});

test('wholeDays matches an exact BigInt reference for the largest safe hour count', () => {
  const hours = Number.MAX_SAFE_INTEGER;
  const hoursBig = BigInt(hours);
  const expected = referenceWholeDays(hours);

  // Closed-form cross-check of the reference itself: the floor quotient is
  // the unique q with 24q <= hours < 24(q + 1).
  const closedForm = (hoursBig - (hoursBig % 24n)) / 24n;
  assert.equal(expected, closedForm);
  assert.equal(24n * expected <= hoursBig, true);
  assert.equal(hoursBig < 24n * (expected + 1n), true);
  assert.equal(expected >= 0n, true);
  assert.equal(expected <= BigInt(Number.MAX_SAFE_INTEGER), true);

  assert.equal(wholeDays(hours), Number(expected));
  assert.equal(BigInt(wholeDays(hours)), expected);
});
