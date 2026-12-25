import { disputeCharge, EVIDENCE, REASONS } from "./disputes.mjs";
import { DomainError } from "./errors.mjs";
import { feesFor } from "./money.mjs";

// The payment state machine. A payment is the sum of its events: `evolve` applies one event,
// and each decision below checks the current state before it allows a new one.
// Nothing here touches a database, a clock or the network, so every rule can be tested alone.

export const STATUS = {
  CREATED: "created", // saved, nothing sent yet
  SENT: "sent", // a processor has the request, and we are waiting for its answer
  PENDING: "pending", // the answer never came: the customer may or may not have been charged
  CAPTURED: "captured",
  FAILED: "failed",
  PARTLY_REFUNDED: "partly_refunded",
  REFUNDED: "refunded",
};

// Which events each status accepts. Anything else is a bug or an attack, and is refused.
const ALLOWED = {
  [STATUS.CREATED]: ["risk_checked", "sent", "failed"],
  [STATUS.SENT]: ["answered"],
  [STATUS.PENDING]: ["captured", "failed"],
  [STATUS.CAPTURED]: ["refunded", "settled", "disputed", "dispute_answered", "dispute_closed"],
  [STATUS.PARTLY_REFUNDED]: ["refunded", "settled", "disputed", "dispute_answered", "dispute_closed"],
  [STATUS.FAILED]: [],
  [STATUS.REFUNDED]: ["settled"],
};

export const evolve = (payment, event) => {
  const { type, data, at } = event;
  const version = (payment?.version ?? 0) + 1;
  switch (type) {
    case "created":
      return { ...data, status: STATUS.CREATED, attempts: [], refunds: [], refunded: 0, createdAt: at, updatedAt: at, version };
    case "risk_checked":
      return { ...payment, risk: data, updatedAt: at, version };
    case "sent":
      return { ...payment, status: STATUS.SENT, attempts: [...payment.attempts, { processor: data.processor, sentAt: at }], updatedAt: at, version };
    case "answered": {
      const attempts = [...payment.attempts];
      attempts[attempts.length - 1] = { ...attempts.at(-1), outcome: data.outcome, code: data.code, latency: data.latency };
      // A clear "not charged" makes it safe to try elsewhere. After silence, or a yes, it is not.
      const status = ["timeout", "approved"].includes(data.outcome) ? STATUS.PENDING : STATUS.CREATED;
      return { ...payment, status, attempts, updatedAt: at, version };
    }
    case "captured":
      return { ...payment, status: STATUS.CAPTURED, ...data, capturedAt: at, updatedAt: at, version };
    case "failed":
      return { ...payment, status: STATUS.FAILED, failure: data, updatedAt: at, version };
    case "refunded": {
      const refunded = payment.refunded + data.amount;
      const status = refunded === payment.amount ? STATUS.REFUNDED : STATUS.PARTLY_REFUNDED;
      return { ...payment, status, refunded, refunds: [...payment.refunds, { ...data, at }], updatedAt: at, version };
    }
    case "settled":
      return { ...payment, settlementId: data.settlementId, updatedAt: at, version };
    case "disputed":
      return { ...payment, dispute: { ...data, status: "open", openedAt: at }, updatedAt: at, version };
    case "dispute_answered":
      return { ...payment, dispute: { ...payment.dispute, status: "under_review", evidence: data, answeredAt: at }, updatedAt: at, version };
    case "dispute_closed":
      return { ...payment, dispute: { ...payment.dispute, status: data.outcome, note: data.note, fee: data.fee, tax: data.tax, closedAt: at }, updatedAt: at, version };
    default:
      throw new Error(`Unknown event type ${type}`);
  }
};

export const replay = (events) => events.reduce(evolve, null);

const allow = (payment, type) => {
  if (!ALLOWED[payment.status].includes(type)) {
    throw new DomainError("invalid_transition", `A ${payment.status.replace("_", " ")} payment cannot be ${type.replace("_", " ")}`, 409);
  }
};

const METHODS = ["upi", "card", "netbanking"];
const MAX_AMOUNT = 50_00_000_00; // 50 lakh rupees

export const create = (input) => {
  const { amount, method } = input;
  if (!Number.isInteger(amount) || amount < 100) throw new DomainError("invalid_amount", "The amount must be a whole number of paise, at least 100");
  if (amount > MAX_AMOUNT) throw new DomainError("invalid_amount", "The amount is above the limit for one payment");
  if (!METHODS.includes(method)) throw new DomainError("invalid_method", `The method must be one of ${METHODS.join(", ")}`);
  return { type: "created", data: input };
};

export const checkRisk = (payment, assessment) => (allow(payment, "risk_checked"), { type: "risk_checked", data: assessment });
export const send = (payment, processor) => (allow(payment, "sent"), { type: "sent", data: { processor } });
export const answer = (payment, { outcome, code, latency }) => (allow(payment, "answered"), { type: "answered", data: { outcome, code, latency } });

export const capture = (payment, { late = false } = {}) => {
  allow(payment, "captured");
  return { type: "captured", data: { processor: payment.attempts.at(-1).processor, late, ...feesFor(payment.method, payment.amount) } };
};

export const fail = (payment, code, message) => (allow(payment, "failed"), { type: "failed", data: { code, message } });

export const refund = (payment, { refundId, amount = payment.amount - payment.refunded, reason = "" }) => {
  allow(payment, "refunded");
  // The bank may already be returning this money. A refund now would pay the customer twice.
  if (isDisputeActive(payment)) throw new DomainError("dispute_open", "This payment is in dispute. Answer the dispute instead of refunding it", 409);
  if (!Number.isInteger(amount) || amount < 1) throw new DomainError("invalid_amount", "The refund must be a whole number of paise");
  if (amount > payment.amount - payment.refunded) throw new DomainError("refund_too_large", "The refund is larger than what is left of this payment", 422);
  return { type: "refunded", data: { refundId, amount, reason } };
};

export const isDisputeActive = ({ dispute }) => ["open", "under_review"].includes(dispute?.status);

export const dispute = (payment, { disputeId, reason, respondBy }) => {
  allow(payment, "disputed");
  if (payment.dispute) throw new DomainError("already_disputed", "This payment was already disputed", 409);
  if (!REASONS[reason]) throw new DomainError("invalid_reason", "Unknown dispute reason");
  return { type: "disputed", data: { disputeId, reason, respondBy, amount: payment.amount - payment.refunded } };
};

export const answerDispute = (payment, { items, summary }) => {
  if (payment.dispute?.status !== "open") throw new DomainError("dispute_not_open", "This dispute is not waiting for an answer", 409);
  if (!items.length || items.some((item) => !EVIDENCE[item])) throw new DomainError("invalid_evidence", "Choose at least one piece of evidence");
  return { type: "dispute_answered", data: { items, summary } };
};

export const closeDispute = (payment, { outcome, note }) => {
  if (!isDisputeActive(payment)) throw new DomainError("dispute_closed", "This dispute is already closed", 409);
  return { type: "dispute_closed", data: { outcome, note, amount: payment.dispute.amount, ...(outcome === "lost" && disputeCharge()) } };
};

export const settle = (payment, settlementId) => (allow(payment, "settled"), { type: "settled", data: { settlementId } });
