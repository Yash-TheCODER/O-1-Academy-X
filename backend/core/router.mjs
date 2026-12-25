// Chooses which processor gets a payment, and stops using one that keeps failing.

const FAILURES_TO_OPEN = 3;
export const COOL_DOWN = 20_000;

export const CLOSED = { failures: 0, openedAt: null };

// The circuit breaker. Closed: use it. Open: skip it, so customers do not wait for a processor
// that is down. Half-open: after a pause, let one payment test whether it has recovered.
export const breakerState = (breaker = CLOSED, now) => {
  if (!breaker.openedAt) return "closed";
  return now - breaker.openedAt >= COOL_DOWN ? "half_open" : "open";
};

export const nextBreaker = (breaker = CLOSED, healthy, now) => {
  if (healthy) return breaker.failures ? CLOSED : breaker; // the same object when nothing changed
  const failures = breaker.failures + 1;
  const trips = failures >= FAILURES_TO_OPEN || breakerState(breaker, now) === "half_open";
  return { failures, openedAt: trips ? now : breaker.openedAt };
};

// Routing strategies share one shape, so a new one is a new entry. Higher is better.
export const STRATEGIES = {
  balanced: { name: "Balanced", about: "Weighs success rate, cost and speed.", score: (p) => p.successRate * 100 - p.costPercent * 6 - p.latency / 150 },
  success: { name: "Highest success", about: "Fewer failed payments, whatever it costs.", score: (p) => p.successRate * 100 },
  cost: { name: "Lowest cost", about: "Cheapest processor first.", score: (p) => -p.costPercent },
};

export const rank = (processors, { strategy, breakers, method, now }) =>
  processors
    .filter((processor) => processor.methods.includes(method) && breakerState(breakers[processor.id], now) !== "open")
    .sort((a, b) => STRATEGIES[strategy].score(b) - STRATEGIES[strategy].score(a));
