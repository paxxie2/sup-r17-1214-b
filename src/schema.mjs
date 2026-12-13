const EMPTY_RESULT = () => ({ version: 2, ids: [], total: 0, rejected: [] });

const isRecord = (row) => row !== null && typeof row === 'object';

const isValidRow = (row) => {
  if (!isRecord(row)) {
    return false;
  }

  const { id, cents } = row;

  return typeof id === 'string' && id.length > 0 && typeof cents === 'number' && Number.isInteger(cents);
};

/**
 * Batch import wire protocol v2.
 *
 * Accepts a row only when `id` is a nonempty string and `cents` is an integer
 * (negative values are allowed so refunds are imported). Only the first valid
 * occurrence of each exact id is accepted; later duplicates and every invalid
 * row are reported by zero-based row index. Invalid rows never reserve an id,
 * so a valid row following an invalid row with the same id is still accepted.
 *
 * @param {Array<unknown>} rows
 * @returns {{version: number, ids: string[], total: number, rejected: number[]}}
 */
export const importRows = (rows) => {
  if (!Array.isArray(rows)) {
    return EMPTY_RESULT();
  }

  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];

    if (!isValidRow(row) || seen.has(row.id)) {
      rejected.push(index);
      continue;
    }

    seen.add(row.id);
    ids.push(row.id);
    total += row.cents;
  }

  return { version: 2, ids, total, rejected };
};

/**
 * Number of unique accepted ids under the `importRows` rules.
 *
 * Delegates to `importRows` so the acceptance rules cannot drift: invalid rows
 * (including `null`) and later duplicates of an already accepted id are not
 * counted, while refunds (negative integer `cents`) are accepted like any other
 * valid row. Non-array input counts as 0.
 *
 * @param {Array<unknown>} rows
 * @returns {number}
 */
export const acceptedCount = (rows) => importRows(rows).ids.length;

export default importRows;
