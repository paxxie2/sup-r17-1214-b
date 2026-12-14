export const add = (a, b) => a + b;

export function sumEvents(events) {
  const seen = new Set();
  let total = 0;
  for (const event of events) {
    if (seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);
    total += event.kind === 'refund' ? -event.cents : event.cents;
  }
  return total;
}
