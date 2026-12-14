export const paymentIds = (events) => {
  const seen = new Set();

  if (events === null || events === undefined) {
    return [];
  }

  for (const event of events) {
    if (!seen.has(event.id)) {
      seen.add(event.id);
    }
  }

  return Array.from(seen);
};
