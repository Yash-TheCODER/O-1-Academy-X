import { adviseOnDispute } from "../../../backend/shared/assistant.mjs";
import { ACCOUNTS, whyNoPayout } from "../../../backend/shared/money.mjs";
import { RequestError } from "../../services/RequestError";
import { formatPaise, fullName } from "../../utils/format";
import content from "../content.json";
import { findCourse, personOf } from "../courseViews";
import { db, lecturesOf, newId } from "../database";
import { instructorBalance, recordCharge, recordDispute, recordPayout, recordPurchase, statementFor, trialBalance } from "../demoLedger";

const DAY = 24 * 60 * 60 * 1000;

const accountNames = () =>
  Object.fromEntries(content.instructors.map(({ id }) => [ACCOUNTS.instructor(id), fullName(personOf(id))]));

const findDispute = (id) => {
  const dispute = db.disputes.find(({ _id }) => _id === id);
  if (!dispute) throw new RequestError("We could not find that dispute", 404);
  return dispute;
};
// The sample dispute brings its own facts. For the guest's own, they come from the sandbox.
const factsOf = (dispute) =>
  dispute.facts ?? {
    lessonsDone: db.enrollments[dispute.course]?.completed.length ?? 0,
    lessonsTotal: lecturesOf(findCourse(dispute.course)).length,
    otherPayments: 0,
    daysAfterPurchase: Math.max(0, Math.round((new Date(dispute.createdAt) - new Date(dispute.order.paidAt)) / DAY)),
  };

// Earnings, payouts, disputes and the books.
export const financeRoutes = {
  "GET /finance/earnings": ({ user }) => ({
    data: {
      ...instructorBalance(db.ledger, user._id),
      payouts: db.payouts.filter(({ instructor }) => instructor._id === user._id),
      statement: statementFor(db.ledger, user._id),
    },
  }),
  "POST /finance/payouts": ({ user }) => {
    if (db.payouts.some(({ instructor, status }) => instructor._id === user._id && status === "requested")) {
      throw new RequestError("You already have a payout on its way", 409);
    }
    const { available } = instructorBalance(db.ledger, user._id);
    const refusal = whyNoPayout(available);
    if (refusal) throw new RequestError(refusal, 400);
    const payout = { _id: newId(), instructor: personOf(user._id), amount: available, status: "requested", createdAt: new Date().toISOString() };
    db.payouts.unshift(payout);
    recordPayout(db.ledger, payout, "requested");
    return { data: payout };
  },
  "GET /finance/overview": () => ({
    data: { ...trialBalance(db.ledger), names: accountNames(), payouts: [...db.payouts].sort((a, b) => b.status.localeCompare(a.status)) },
  }),
  "GET /finance/journal": ({ params }) => {
    const limit = 25;
    const page = Number(params?.page ?? 1);
    const sorted = [...db.ledger].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return {
      data: sorted.slice((page - 1) * limit, page * limit),
      names: accountNames(),
      pagination: { page, limit, total: sorted.length, totalPages: Math.ceil(sorted.length / limit) },
    };
  },
  "POST /finance/payouts/settle": ({ body }) => {
    const payout = db.payouts.find(({ _id }) => _id === body.payoutId);
    if (payout?.status !== "requested") throw new RequestError("This payout was already settled", 409);
    if (body.decision === "paid" && !body.bankReference) throw new RequestError("Add the bank reference for this transfer", 400);
    Object.assign(payout, { status: body.decision, bankReference: body.bankReference });
    recordPayout(db.ledger, payout, body.decision);
    return { message: body.decision === "paid" ? "Payout marked as paid" : "Payout returned to the instructor" };
  },
  "GET /finance/disputes": () => ({
    data: db.disputes.map((dispute) => ({ ...dispute, facts: factsOf(dispute) })).sort((a, b) => (b.status === "open") - (a.status === "open")),
  }),
  "POST /finance/disputes/draft": ({ body }) => {
    const dispute = findDispute(body.disputeId);
    return { data: { source: "rules", ...adviseOnDispute({ ...dispute, ...factsOf(dispute), studentName: dispute.user.firstName, amount: formatPaise(dispute.amount) }) } };
  },
  "POST /finance/disputes/settle": ({ body }) => {
    const dispute = findDispute(body.disputeId);
    if (dispute.status !== "open") throw new RequestError("This dispute was already decided", 409);
    const refunded = body.decision === "refund";
    Object.assign(dispute, { facts: factsOf(dispute), status: refunded ? "refunded" : "rejected", reply: body.reply });
    recordDispute(db.ledger, dispute, dispute.status);
    const item = refunded && db.orders.find(({ _id }) => _id === dispute.order._id)?.items.find(({ course }) => course._id === dispute.course);
    if (item) {
      item.refundedAt = new Date().toISOString();
      delete db.enrollments[dispute.course];
    }
    return { message: refunded ? "Refunded to the student" : "Closed. The money is back with the instructor" };
  },
  "POST /finance/reconcile": () => {
    const lost = db.lostOrders.splice(0);
    for (const order of lost) {
      order.items.forEach((item) => recordPurchase(db.ledger, order, item));
      recordCharge(db.ledger, order, order.items.reduce((sum, { price }) => sum + price, 0), order.items[0].courseName);
    }
    const { balanced, debits, credits } = trialBalance(db.ledger);
    return {
      data: {
        ranAt: new Date().toISOString(),
        orders: { checked: lost.length, recovered: lost.length },
        ledger: { events: db.ledger.length, repaired: 0 },
        balanced,
        difference: debits - credits,
      },
    };
  },
};
