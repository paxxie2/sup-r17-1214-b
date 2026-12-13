/**
 * v1 wire protocol for a public category summary.
 *
 * `groupAmounts(events)` returns `{ version: 1, totals: [{ category, cents }] }`
 * where categories are distinct, ordered by first appearance in `events`, and
 * `cents` is the integer sum of all amounts recorded for that category.
 */

/**
 * @typedef {{ category: string, cents: number }} CategoryEvent
 * @typedef {{ category: string, cents: number }} CategoryTotal
 * @typedef {{ version: 1, totals: CategoryTotal[] }} CategorySummaryV1
 */

/**
 * Groups category amounts into the v1 wire shape.
 *
 * Validation is eager and fails fast: any event with a non-string `category`
 * or a non-integer `cents` (including `NaN`, `Infinity`, floats and numeric
 * strings) rejects the whole call with a `TypeError`, so no partial result can
 * leak. Negative `cents` (refunds) are summed normally and are never clamped.
 *
 * @param {CategoryEvent[]} events
 * @returns {CategorySummaryV1}
 * @throws {TypeError} when `events` is not an array or an event is invalid
 */
export function groupAmounts(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('events must be an array');
  }

  const order = [];
  const sums = new Map();

  for (const event of events) {
    const { category, cents } = event ?? {};

    if (typeof category !== 'string') {
      throw new TypeError('category must be a string');
    }
    if (!Number.isInteger(cents)) {
      throw new TypeError('cents must be an integer');
    }

    if (!sums.has(category)) {
      sums.set(category, 0);
      order.push(category);
    }
    sums.set(category, sums.get(category) + cents);
  }

  return {
    version: 1,
    totals: order.map((category) => ({ category, cents: sums.get(category) })),
  };
}
