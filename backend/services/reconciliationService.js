const LedgerTransaction = require("../models/LedgerTransaction");
const Dispute = require("../models/Dispute");
const Order = require("../models/Order");
const Payout = require("../models/Payout");
const { getRazorpay } = require("../config/razorpay");
const {
  recordCharge, recordDisputeOpened, recordDisputeRefunded, recordDisputeRejected, recordPayoutPaid, recordPayoutRejected, recordPayoutRequest,
  recordPurchase, recordRefund, trialBalance,
} = require("./ledgerService");
const { fetchCharges, saveCharges } = require("./chargeService");
const { completeOrder } = require("./enrollmentService");

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

// A student can pay and lose their connection before we hear about it.
// Ask Razorpay about every recent order that still looks unpaid.
const recoverPaidOrders = async () => {
  const orders = await Order.find({
    status: "created",
    razorpayOrderId: { $exists: true },
    createdAt: { $gt: new Date(Date.now() - 7 * DAY), $lt: new Date(Date.now() - 15 * MINUTE) },
  }).limit(200);
  if (!orders.length) return { checked: 0, recovered: 0 };

  const razorpay = getRazorpay();
  let recovered = 0;
  for (const order of orders) {
    const { items = [] } = await razorpay.orders.fetchPayments(order.razorpayOrderId);
    const captured = items.find((payment) => payment.status === "captured");
    if (!captured) continue;
    await completeOrder(order, captured.id);
    await saveCharges(order, captured);
    recovered += 1;
  }
  return { checked: orders.length, recovered };
};

// Razorpay may not know its fee yet at the moment a student pays. Ask again for the ones we miss.
const fetchMissingCharges = async () => {
  const orders = await Order.find({ status: "paid", amount: { $gt: 0 }, gatewayFee: { $exists: false }, paidAt: { $gt: new Date(Date.now() - 90 * DAY) } }).limit(100);
  for (const order of orders) await fetchCharges(order);
};

// The process can stop between saving a record and writing its ledger entry.
// Recording again is harmless, so write whatever is missing.
const repairLedger = async () => {
  const since = { $gt: new Date(Date.now() - 90 * DAY) };
  const [orders, payouts, disputes] = await Promise.all([
    Order.find({ status: "paid", paidAt: since }),
    Payout.find({ createdAt: since, amount: { $gt: 0 } }),
    Dispute.find({ createdAt: since }).populate("order", "paidAt"),
  ]);

  const expected = new Map();
  const disputed = new Set(disputes.filter(({ status }) => status === "refunded").map(({ order, course }) => `${order._id}:${course}`));
  for (const order of orders) {
    for (const item of order.items.filter(({ price }) => price > 0)) {
      expected.set(`purchase:${order._id}:${item.course}`, () => recordPurchase(order, item, order.paidAt));
      // A lost dispute also returns the money, but it has an entry of its own.
      if (item.refundedAt && !disputed.has(`${order._id}:${item.course}`)) expected.set(`refund:${order._id}:${item.course}`, () => recordRefund(order, item));
    }
  }
  for (const order of orders.filter(({ gatewayFee }) => gatewayFee)) expected.set(`charge:${order._id}`, () => recordCharge(order));
  for (const dispute of disputes) {
    expected.set(`dispute:${dispute._id}:opened`, () => recordDisputeOpened(dispute, dispute.order));
    if (dispute.status === "refunded") expected.set(`dispute:${dispute._id}:refunded`, () => recordDisputeRefunded(dispute, dispute.order));
    if (dispute.status === "rejected") expected.set(`dispute:${dispute._id}:rejected`, () => recordDisputeRejected(dispute, dispute.order));
  }
  for (const payout of payouts) {
    expected.set(`payout:${payout._id}:requested`, () => recordPayoutRequest(payout));
    const settledBy = payout.history.at(-1)?.by;
    if (payout.status === "paid") expected.set(`payout:${payout._id}:paid`, () => recordPayoutPaid(payout, settledBy));
    if (payout.status === "rejected") expected.set(`payout:${payout._id}:rejected`, () => recordPayoutRejected(payout, settledBy));
  }

  const found = new Set(await LedgerTransaction.find({ reference: { $in: [...expected.keys()] } }).distinct("reference"));
  const missing = [...expected].filter(([reference]) => !found.has(reference));
  for (const [, record] of missing) await record();
  return { events: expected.size, repaired: missing.length };
};

exports.reconcile = async () => {
  let orders;
  try {
    orders = await recoverPaidOrders();
    await fetchMissingCharges();
  } catch (error) {
    // Without the gateway we can still check our own books.
    orders = { checked: 0, recovered: 0, error: error.message || "Razorpay could not be reached" };
  }
  const ledger = await repairLedger();
  const { balanced, debits, credits } = await trialBalance();
  return { ranAt: new Date(), orders, ledger, balanced, difference: debits - credits };
};
