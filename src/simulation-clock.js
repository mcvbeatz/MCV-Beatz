// Preserve normal frame timing. Split short stalls instead of losing everything
// after one physics step. Cap work after suspension or severe overload.
export function advanceSimulation(seconds, limit, step) {
  const elapsed = Math.max(0, Math.min(seconds, limit * 4));
  const count = Math.max(1, Math.ceil(elapsed / limit));
  for (let i = 0; i < count; i++) {
    if (step(elapsed / count) === false) break;
  }
}
