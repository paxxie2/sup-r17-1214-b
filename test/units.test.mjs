import assert from 'node:assert/strict';
import test from 'node:test';
import { wholeUnits } from '../src/math.mjs';

test('wholeUnits floors signed cents toward negative infinity', () => {
  assert.equal(wholeUnits(-125), -2);
  assert.equal(wholeUnits(125), 1);
  assert.equal(wholeUnits(0), 0);
});
