import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { importRows } from '../src/schema.mjs';

const repoPath = (relative) => new URL(`../${relative}`, import.meta.url);
const sha256Of = (relative) =>
  createHash('sha256').update(readFileSync(repoPath(relative))).digest('hex');

const emptyResult = () => ({ version: 1, ids: [], total: 0, rejected: [] });

test('returns the v1 wire shape for a simple batch', () => {
  assert.deepEqual(importRows([{ id: 'a', cents: 5 }, { id: 'b', cents: 7 }]), {
    version: 1,
    ids: ['a', 'b'],
    total: 12,
    rejected: [],
  });
});

test('duplicates: only the first valid occurrence of an id is summed', () => {
  assert.deepEqual(importRows([{ id: 'a', cents: 5 }, { id: 'a', cents: 7 }]), {
    version: 1,
    ids: ['a'],
    total: 5,
    rejected: [1],
  });
});

test('duplicates: repeated ids keep first-occurrence order', () => {
  assert.deepEqual(
    importRows([
      { id: 'b', cents: 1 },
      { id: 'a', cents: 2 },
      { id: 'b', cents: 100 },
      { id: 'a', cents: 200 },
    ]),
    { version: 1, ids: ['b', 'a'], total: 3, rejected: [2, 3] }
  );
});

test('invalid first occurrence does not reserve the id', () => {
  assert.deepEqual(importRows([{ id: 'a', cents: 'x' }, { id: 'a', cents: 5 }]), {
    version: 1,
    ids: ['a'],
    total: 5,
    rejected: [0],
  });
});

test('invalid rows are rejected by ascending zero-based index', () => {
  const result = importRows([
    { id: '', cents: 5 },
    { id: 'a', cents: 1 },
    { id: 'b', cents: 1.5 },
    { id: 'c', cents: '3' },
    { id: 'd' },
    { cents: 4 },
    'nope',
    { id: 'e', cents: 2 },
  ]);
  assert.deepEqual(result, {
    version: 1,
    ids: ['a', 'e'],
    total: 3,
    rejected: [0, 2, 3, 4, 5, 6],
  });
});

test('null rows are rejected by index and do not stop the batch', () => {
  assert.deepEqual(importRows([null, { id: 'a', cents: 1 }]), {
    version: 1,
    ids: ['a'],
    total: 1,
    rejected: [0],
  });
  assert.deepEqual(importRows([null]), {
    version: 1,
    ids: [],
    total: 0,
    rejected: [0],
  });
});

test('refunds: negative integer cents are accepted and summed', () => {
  assert.deepEqual(importRows([{ id: 'a', cents: -300 }, { id: 'b', cents: 500 }]), {
    version: 1,
    ids: ['a', 'b'],
    total: 200,
    rejected: [],
  });
  assert.deepEqual(importRows([{ id: 'a', cents: -300 }]), {
    version: 1,
    ids: ['a'],
    total: -300,
    rejected: [],
  });
});

test('zero cents and exact id matching', () => {
  assert.deepEqual(importRows([{ id: 'a', cents: 0 }, { id: 'A', cents: 4 }, { id: ' a', cents: 9 }]), {
    version: 1,
    ids: ['a', 'A', ' a'],
    total: 13,
    rejected: [],
  });
});

test('empty and null input return the empty v1 result', () => {
  assert.deepEqual(importRows([]), emptyResult());
  assert.deepEqual(importRows(null), emptyResult());
  assert.deepEqual(importRows(undefined), emptyResult());
});

test('input rows are not mutated', () => {
  const row = Object.freeze({ id: 'a', cents: 5 });
  const rows = Object.freeze([row, Object.freeze({ id: 'a', cents: 7 })]);
  assert.deepEqual(importRows(rows), { version: 1, ids: ['a'], total: 5, rejected: [1] });
  assert.deepEqual(rows, [{ id: 'a', cents: 5 }, { id: 'a', cents: 7 }]);
});

test('package.json is unchanged (no dependency or script edits)', () => {
  assert.equal(
    sha256Of('package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245'
  );
});

test('CI workflow is unchanged', () => {
  assert.equal(
    sha256Of('.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136'
  );
});

test('workflow directory contains exactly ci.yml', () => {
  const entries = readdirSync(repoPath('.github/workflows/')).sort();
  assert.deepEqual(entries, ['ci.yml']);
});
