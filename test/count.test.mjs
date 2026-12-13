import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptedCount } from '../src/schema.mjs';

test('acceptedCount counts unique accepted ids for a simple batch', () => {
  assert.equal(acceptedCount([{ id: 'a', cents: 5 }, { id: 'b', cents: 7 }]), 2);
});

test('acceptedCount: invalid first occurrence does not reserve the id', () => {
  assert.equal(acceptedCount([{ id: 'a', cents: 'x' }, { id: 'a', cents: 5 }]), 1);
  assert.equal(
    acceptedCount([
      { id: '', cents: 5 },
      { id: 'a', cents: 1 },
      { id: 'b', cents: 1.5 },
      { id: 'a', cents: 2 },
      null,
      { id: 'c', cents: 3 },
    ]),
    2
  );
});

test('acceptedCount: subsequent valid duplicates are not counted', () => {
  assert.equal(acceptedCount([{ id: 'a', cents: 5 }, { id: 'a', cents: 7 }]), 1);
  assert.equal(
    acceptedCount([
      { id: 'b', cents: 1 },
      { id: 'a', cents: 2 },
      { id: 'b', cents: 100 },
      { id: 'a', cents: 200 },
    ]),
    2
  );
});

test('acceptedCount: empty and non-array input count zero', () => {
  assert.equal(acceptedCount([]), 0);
  assert.equal(acceptedCount(null), 0);
  assert.equal(acceptedCount(undefined), 0);
  assert.equal(acceptedCount([null, { id: '', cents: 1 }, { cents: 2 }]), 0);
});

test('acceptedCount: refunds are accepted rows', () => {
  assert.equal(acceptedCount([{ id: 'a', cents: -300 }, { id: 'b', cents: 500 }]), 2);
  assert.equal(acceptedCount([{ id: 'a', cents: -300 }]), 1);
  assert.equal(acceptedCount([{ id: 'a', cents: -300 }, { id: 'a', cents: -100 }]), 1);
  assert.equal(acceptedCount([{ id: 'a', cents: 0 }]), 1);
});
