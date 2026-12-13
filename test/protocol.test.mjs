import assert from 'node:assert/strict';
import test from 'node:test';
import { groupAmounts } from '../src/schema.mjs';

test('groupAmounts returns the v1 envelope for the empty case', () => {
  const result = groupAmounts([]);
  assert.equal(result.version, 1);
  assert.ok(Array.isArray(result.totals));
  assert.deepStrictEqual(result, { version: 1, totals: [] });
});

test('groupAmounts sums repeated categories into one entry per category', () => {
  assert.deepStrictEqual(
    groupAmounts([
      { category: 'food', cents: 100 },
      { category: 'rent', cents: 5000 },
      { category: 'food', cents: 250 },
      { category: 'food', cents: 1 },
    ]),
    {
      version: 1,
      totals: [
        { category: 'food', cents: 351 },
        { category: 'rent', cents: 5000 },
      ],
    },
  );
});

test('groupAmounts orders distinct categories by first appearance', () => {
  const result = groupAmounts([
    { category: 'zeta', cents: 1 },
    { category: 'alpha', cents: 2 },
    { category: 'zeta', cents: 3 },
    { category: 'mid', cents: 4 },
    { category: 'alpha', cents: 5 },
  ]);
  assert.deepStrictEqual(
    result.totals.map((entry) => entry.category),
    ['zeta', 'alpha', 'mid'],
  );
  assert.deepStrictEqual(result.totals, [
    { category: 'zeta', cents: 4 },
    { category: 'alpha', cents: 7 },
    { category: 'mid', cents: 4 },
  ]);
});

test('groupAmounts sums refunds as negative amounts without clamping', () => {
  assert.deepStrictEqual(
    groupAmounts([
      { category: 'books', cents: 1200 },
      { category: 'books', cents: -450 },
      { category: 'travel', cents: -300 },
      { category: 'travel', cents: -200 },
    ]),
    {
      version: 1,
      totals: [
        { category: 'books', cents: 750 },
        { category: 'travel', cents: -500 },
      ],
    },
  );
});

test('groupAmounts keeps zero amounts and the empty-string category', () => {
  assert.deepStrictEqual(
    groupAmounts([
      { category: '', cents: 0 },
      { category: 'misc', cents: 0 },
      { category: '', cents: 25 },
    ]),
    {
      version: 1,
      totals: [
        { category: '', cents: 25 },
        { category: 'misc', cents: 0 },
      ],
    },
  );
});

test('groupAmounts emits exactly version, totals, category and cents', () => {
  const result = groupAmounts([{ category: 'food', cents: 100 }]);
  assert.deepStrictEqual(Object.keys(result).sort(), ['totals', 'version']);
  assert.equal(result.totals.length, 1);
  assert.deepStrictEqual(Object.keys(result.totals[0]).sort(), ['category', 'cents']);
  assert.equal(typeof result.totals[0].cents, 'number');
});

test('groupAmounts rejects non-string categories with TypeError', () => {
  const invalidCategories = [
    { category: 1, cents: 100 },
    { category: null, cents: 100 },
    { category: undefined, cents: 100 },
    { category: { name: 'food' }, cents: 100 },
    { cents: 100 },
  ];
  for (const event of invalidCategories) {
    assert.throws(() => groupAmounts([event]), TypeError);
  }
});

test('groupAmounts rejects non-integer cents with TypeError', () => {
  const invalidAmounts = [
    { category: 'food', cents: 10.5 },
    { category: 'food', cents: '100' },
    { category: 'food', cents: NaN },
    { category: 'food', cents: Infinity },
    { category: 'food', cents: null },
    { category: 'food' },
  ];
  for (const event of invalidAmounts) {
    assert.throws(() => groupAmounts([event]), TypeError);
  }
});

test('groupAmounts rejects an invalid event even after valid ones', () => {
  assert.throws(
    () =>
      groupAmounts([
        { category: 'food', cents: 100 },
        { category: 'food', cents: 0.5 },
      ]),
    TypeError,
  );
});

test('groupAmounts rejects non-array events with TypeError', () => {
  for (const events of [null, undefined, 42, 'nope', {}]) {
    assert.throws(() => groupAmounts(events), TypeError);
  }
});
