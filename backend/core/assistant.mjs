import { EVIDENCE, REASONS } from "./disputes.mjs";
import { PROCESSORS } from "./processors.mjs";
import { STATUS } from "./payment.mjs";

// The assistant's facts and its fallback answers. Facts are worked out here, in code, and
// never by a language model. When Claude is available it only puts them into words; when it
// is not (guest mode, no key, an outage), these plain answers are used instead.

const rupees = (paise) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const bank = (id) => PROCESSORS.find((processor) => processor.id === id)?.name ?? "the bank";

const FAILURES = {
  insufficient_funds: ["The customer did not have enough money in the account.", "Ask them to try another card or UPI. Trying the same card again will fail again."],
  bank_declined: ["The customer's bank said no without giving a reason. That is common, and usually temporary.", "Ask the customer to try again in a few minutes, or with another method."],
  blocked_by_risk: ["Our risk rules stopped it before it reached a bank, so nothing was charged.", "If you know this customer, loosen the rule under Risk and ask them to pay again."],
  no_processor: ["Every processor that supports this method was down.", "Nothing was charged. Ask the customer to try again shortly."],
  not_charged: ["The bank's reply was lost. Reconciliation asked the bank, and it has no record of a charge.", "It is safe to ask the customer to pay again."],
};

export const explainPayment = ({ payment }) => {
  const { attempts, status, failure, risk, dispute } = payment;
  const down = attempts.filter(({ outcome }) => outcome === "unavailable").map(({ processor }) => bank(processor));
  const detour = down.length ? ` ${down.join(" and ")} did not answer, so it was sent to another bank. That was safe, because the first one never received it.` : "";

  if (status === STATUS.PENDING || status === STATUS.SENT) {
    return {
      headline: "We do not know yet whether the customer was charged",
      detail: `${bank(attempts.at(-1).processor)} received the payment, but its answer never came back.${detour}`,
      next: "Run reconciliation: it asks the bank what happened. Do not charge the customer again before that.",
    };
  }
  if (status === STATUS.FAILED) {
    const [detail, next] = FAILURES[failure.code] ?? [failure.message, "Ask the customer to try again."];
    const rules = failure.code === "blocked_by_risk" ? ` ${risk.reasons.map(({ message }) => message).join(". ")}.` : "";
    return { headline: "This payment failed", detail: detail + rules + detour, next };
  }
  const late = payment.late ? " The bank's first answer was lost, and reconciliation found the charge later." : "";
  const share = `You receive ${rupees(payment.net)} after a fee of ${rupees(payment.fee)} and ${rupees(payment.tax)} GST.`;
  if (dispute) {
    const { name } = REASONS[dispute.reason];
    const states = {
      open: ["The customer's bank is waiting for your answer", `The claim is: ${name.toLowerCase()}. ${rupees(dispute.amount)} is on hold until it is decided.`, `Send evidence by ${dispute.respondBy.slice(0, 10)}. Without an answer the dispute is lost.`],
      under_review: ["The bank is looking at your evidence", `${rupees(dispute.amount)} stays on hold until it decides.`, "Nothing to do for now."],
      won: ["You won this dispute", `${rupees(dispute.amount)} is back in your balance.`, "Nothing to do."],
      lost: ["This dispute was lost", `${rupees(dispute.amount)} went back to the customer, and a charge of ${rupees(dispute.fee + dispute.tax)} was added. ${dispute.note}.`, "Keep access logs and receipts at hand, so the next answer is complete."],
    };
    const [headline, detail, next] = states[dispute.status];
    return { headline, detail, next };
  }
  if (payment.refunded) {
    return { headline: status === STATUS.REFUNDED ? "Paid, then refunded in full" : "Paid, then partly refunded", detail: `${rupees(payment.refunded)} went back to the customer. The fee is not returned, because the bank did process the payment.`, next: "Nothing to do." };
  }
  return { headline: "This payment went through", detail: `${bank(payment.processor)} approved it.${detour}${late} ${share}`, next: payment.settlementId ? "It has been paid out to you." : "It will be part of your next settlement." };
};

// What we can actually prove about a payment. The assistant may only offer these.
export const availableEvidence = ({ payment }) => {
  const items = ["receipt", "policy"];
  if (payment.method !== "netbanking") items.push("authentication");
  items.push("access_log");
  return items;
};

export const draftEvidence = ({ payment }) => {
  const have = availableEvidence({ payment });
  const { needs, name } = REASONS[payment.dispute.reason];
  const items = needs.filter((item) => have.includes(item));
  const missing = needs.filter((item) => !have.includes(item));
  const date = payment.capturedAt.slice(0, 10);
  return {
    items,
    missing,
    summary: [
      `The customer's claim is: ${name.toLowerCase()}.`,
      `Payment ${payment.id} of ${rupees(payment.amount)} for "${payment.description}" was made on ${date} with ${payment.instrument.label}${payment.method === "card" ? " and confirmed with an OTP" : payment.method === "upi" ? " and confirmed with a UPI PIN" : ""}.`,
      items.length ? `We attach: ${items.map((item) => EVIDENCE[item].toLowerCase()).join("; ")}.` : "",
      payment.refunded ? `${rupees(payment.refunded)} was already refunded.` : "No refund was requested before this dispute.",
    ].filter(Boolean).join(" "),
  };
};

// A short summary of one merchant's numbers: small enough for a prompt, and without
// names, emails or card details.
export const collectFacts = async (platform, merchantId) => {
  const [overview, statement, disputes, failures] = await Promise.all([
    platform.overview(merchantId), platform.statement(merchantId), platform.listDisputes(merchantId), platform.listPayments(merchantId, { status: STATUS.FAILED, limit: 100 }),
  ]);
  const reasons = {};
  for (const { failure } of failures.payments) reasons[failure.code] = (reasons[failure.code] ?? 0) + 1;
  return {
    last24Hours: { payments: overview.payments, captured: overview.captured, failed: overview.failed, blockedByRisk: overview.blocked, waitingForBank: overview.pending, rerouted: overview.rerouted, volume: rupees(overview.volume) },
    processors: overview.processors.map(({ name, up, breaker, attempts, approved, costPercent }) => ({ name, up, circuitBreaker: breaker, attempts, approved, costPercent })),
    failureReasons: reasons,
    money: Object.fromEntries(["collected", "fees", "tax", "refunds", "disputesHeld", "disputesLost", "disputeCharges", "paidOut", "due"].map((key) => [key, rupees(statement[key])])),
    disputes: disputes.map(({ dispute }) => ({ status: dispute.status, reason: REASONS[dispute.reason].name, amount: rupees(dispute.amount), respondBy: dispute.respondBy.slice(0, 10) })),
    ledgerBalanced: overview.ledger.balanced,
  };
};

const TOPICS = [
  [/fail|declin|success/i, ({ last24Hours: day, failureReasons }) => {
    const top = Object.entries(failureReasons).sort((a, b) => b[1] - a[1])[0];
    const rate = day.payments ? Math.round((day.captured / day.payments) * 100) : 0;
    return `${rate}% of payments succeeded in the last 24 hours: ${day.captured} of ${day.payments}.${top ? ` The most common reason for a failure overall is "${top[0].replace(/_/g, " ")}" (${top[1]}).` : " Nothing has failed."}`;
  }],
  [/fee|charge|gst|tax|cost/i, ({ money }) => `You have paid ${money.fees} in fees and ${money.tax} in GST on ${money.collected} collected. UPI is free, cards cost 2% and net banking 1.8%, plus 18% GST on the fee. Lost disputes added ${money.disputeCharges}.`],
  [/dispute|chargeback/i, ({ disputes }) => {
    const open = disputes.filter(({ status }) => status === "open");
    return open.length ? `${open.length} dispute${open.length > 1 ? "s need" : " needs"} your answer. The first: "${open[0].reason}" for ${open[0].amount}, due by ${open[0].respondBy}.` : `No dispute needs an answer. You have had ${disputes.length} in total.`;
  }],
  [/settle|paid out|payout|owe|get paid|receive|balance/i, ({ money }) => `${money.due} is waiting for your next settlement. ${money.paidOut} has been paid out so far.`],
  [/bank|processor|down|rout|outage/i, ({ processors, last24Hours: day }) => `${processors.map(({ name, up, attempts, approved }) => `${name} is ${up ? "up" : "down"} (${approved} of ${attempts} approved)`).join(", ")}. ${day.rerouted} payment${day.rerouted === 1 ? " was" : "s were"} saved by sending ${day.rerouted === 1 ? "it" : "them"} to another bank.`],
  [/refund/i, ({ money }) => `${money.refunds} has been refunded so far. Fees on refunded payments are not returned.`],
  [/risk|fraud|block/i, ({ last24Hours: day }) => `The risk rules blocked ${day.blockedByRisk} payment${day.blockedByRisk === 1 ? "" : "s"} in the last 24 hours. You can change each rule under Risk.`],
];

export const answerFromFacts = (question, facts) =>
  TOPICS.find(([pattern]) => pattern.test(question))?.[1](facts) ??
  "I can answer questions about success rate, fees, settlements, disputes, refunds, risk and banks. Try one of the suggestions.";
