// v1 batch import wire protocol (dependency-free).
//
// A row is accepted only when:
//   - it is a non-null object, and
//   - `id` is a nonempty string (exact match, no trimming or case folding), and
//   - `cents` is an integer (negative integers, i.e. refunds, are valid).
//
// Only the first *valid* occurrence of each exact id is accepted; later valid
// duplicates are rejected. Invalid rows never reserve an id, so a later valid
// row with the same id is still accepted.

const EMPTY_RESULT = Object.freeze({ version: 1, ids: [], total: 0, rejected: [] });

/**
 * @param {unknown} rows array of records to import
 * @returns {{version: 1, ids: string[], total: number, rejected: number[]}}
 */
export function importRows(rows) {
  if (!Array.isArray(rows)) {
    return { version: 1, ids: [], total: 0, rejected: [] };
  }

  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];

    const valid =
      row !== null &&
      typeof row === 'object' &&
      typeof row.id === 'string' &&
      row.id.length > 0 &&
      Number.isInteger(row.cents);

    if (!valid) {
      rejected.push(index);
      continue;
    }

    if (seen.has(row.id)) {
      rejected.push(index);
      continue;
    }

    seen.add(row.id);
    ids.push(row.id);
    total += row.cents;
  }

  return { version: 1, ids, total, rejected };
}

/**
 * Number of unique accepted ids under the importRows rules.
 *
 * Delegates to importRows so the acceptance rules (nonempty exact-string id,
 * integer cents including refunds, first valid occurrence wins, invalid rows
 * never reserve an id, non-array input yields the empty v1 result) cannot
 * drift from the wire protocol.
 *
 * @param {unknown} rows array of records to import
 * @returns {number}
 */
export function acceptedCount(rows) {
  return importRows(rows).ids.length;
}
