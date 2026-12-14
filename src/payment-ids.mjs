export const paymentIds = (events) => {
  const seen = new Set();
  const ids = [];

  for (const event of events) {
    if (seen.has(event.id)) {
      continue;
    }

    seen.add(event.id);
    ids.push(event.id);
  }

  return ids;
};
