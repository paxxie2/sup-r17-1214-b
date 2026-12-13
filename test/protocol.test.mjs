import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { importRows } from '../src/schema.mjs';

const repoFile = (relativePath) =>
  fileURLToPath(new URL(`../${relativePath}`, import.meta.url));

const sha256 = (relativePath) =>
  createHash('sha256').update(readFileSync(repoFile(relativePath))).digest('hex');

test('duplicate ids keep only the first valid occurrence', () => {
  assert.deepEqual(
    importRows([
      { id: 'a', cents: 100 },
      { id: 'a', cents: 50 },
    ]),
    { version: 2, ids: ['a'], total: 100, rejected: [1] },
  );
});

test('an invalid first occurrence does not reserve the id', () => {
  assert.deepEqual(
    importRows([
      { id: 'a', cents: 'x' },
      { id: 'a', cents: 100 },
    ]),
    { version: 2, ids: ['a'], total: 100, rejected: [0] },
  );
});

test('invalid rows are rejected by ascending zero-based index', () => {
  const rows = [
    { id: 'a', cents: 1 },
    null,
    { id: '', cents: 5 },
    { id: 'b', cents: 2.5 },
    { id: 'a', cents: 9 },
    { id: 'b', cents: 7 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 8,
    rejected: [1, 2, 3, 4],
  });
});

test('negative integer cents are accepted as refunds and summed', () => {
  assert.deepEqual(
    importRows([
      { id: 'sale', cents: 500 },
      { id: 'refund', cents: -200 },
      { id: 'sale', cents: -50 },
    ]),
    { version: 2, ids: ['sale', 'refund'], total: 300, rejected: [2] },
  );
});

test('ids match exactly and keep first-accepted order', () => {
  assert.deepEqual(
    importRows([
      { id: 'b', cents: 1 },
      { id: 'B', cents: 2 },
      { id: 'a', cents: 4 },
      { id: ' b', cents: 8 },
    ]),
    { version: 2, ids: ['b', 'B', 'a', ' b'], total: 15, rejected: [] },
  );
});

test('cents must be an integer and id a nonempty string', () => {
  const rows = [
    { id: 'a', cents: '5' },
    { id: 'b', cents: 1.5 },
    { id: 7, cents: 3 },
    { id: '', cents: 3 },
    { id: 'ok', cents: 3 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['ok'],
    total: 3,
    rejected: [0, 1, 2, 3],
  });
});

test('null rows are rejected without reserving ids', () => {
  assert.deepEqual(importRows([null, { id: 'b', cents: 5 }]), {
    version: 2,
    ids: ['b'],
    total: 5,
    rejected: [0],
  });
});

test('null and empty input return the empty v2 result', () => {
  const empty = { version: 2, ids: [], total: 0, rejected: [] };
  assert.deepEqual(importRows([]), empty);
  assert.deepEqual(importRows(null), empty);
  assert.deepEqual(importRows(undefined), empty);
});

test('result shape is exactly the v2 wire contract', () => {
  const result = importRows([{ id: 'a', cents: 1 }]);
  assert.equal(result.version, 2);
  assert.deepEqual(Object.keys(result).sort(), ['ids', 'rejected', 'total', 'version']);
  assert.ok(Array.isArray(result.ids));
  assert.ok(Array.isArray(result.rejected));
  assert.equal(typeof result.total, 'number');
});

test('package.json keeps its original digest (no dependency changes)', () => {
  assert.equal(
    sha256('package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  );
});

test('ci workflow keeps its original digest (unchanged workflow)', () => {
  assert.equal(
    sha256('.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  );
});

test('workflow directory contains exactly ci.yml', () => {
  const entries = readdirSync(repoFile('.github/workflows')).sort();
  assert.deepEqual(entries, ['ci.yml']);
});
