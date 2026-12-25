// Simulated banks. The platform only knows `charge`, `refund` and `find`, so a real one,
// such as Razorpay, is one more object with those three functions.

export const PROCESSORS = [
  { id: "banyan", name: "Banyan Bank", methods: ["upi", "card", "netbanking"], successRate: 0.985, costPercent: 1.1, latency: 420 },
  { id: "teak", name: "Teak Pay", methods: ["upi", "card"], successRate: 0.972, costPercent: 0.8, latency: 610 },
  { id: "neem", name: "Neem Switch", methods: ["upi", "card", "netbanking"], successRate: 0.955, costPercent: 0.6, latency: 780 },
];

// Test instruments with a fixed result, like the test cards every gateway publishes.
export const TEST_INSTRUMENTS = [
  { id: "ok", method: "upi", label: "priya@nodal", result: "approved", about: "Succeeds" },
  { id: "ok_card", method: "card", label: "4111 1111 1111 1111", result: "approved", about: "Succeeds" },
  { id: "low_funds", method: "card", label: "4000 0000 0000 9995", result: "declined", code: "insufficient_funds", about: "Bank says no: not enough money" },
  { id: "lost_reply", method: "upi", label: "timeout@nodal", result: "timeout", about: "Charged, but the reply is lost" },
  { id: "stolen", method: "card", label: "4000 0000 0000 0069", result: "approved", flagged: true, about: "Reported stolen" },
];

export const mask = (label) => (label.includes("@") ? label : `•••• ${label.replace(/\s/g, "").slice(-4)}`);

// `records` is the bank's own database. We cannot see into it, only ask, which is
// exactly why a lost reply has to be reconciled later.
export const createProcessors = ({ records, random }) => ({
  async charge(processor, payment, isUp) {
    const latency = Math.round(processor.latency * (0.7 + random() * 0.8));
    if (!isUp) return { outcome: "unavailable", code: "connection_refused", latency: 90 };

    const { result, code } = payment.instrument;
    if (result === "declined") return { outcome: "declined", code, latency };
    if (!result && random() > processor.successRate) return { outcome: "declined", code: "bank_declined", latency };

    await records.save({ processor: processor.id, paymentId: payment.id, amount: payment.amount });
    return result === "timeout" ? { outcome: "timeout", code: "no_reply", latency: 8000 } : { outcome: "approved", code: "ok", latency };
  },
  find: (processorId, paymentId) => records.find(processorId, paymentId),
});
