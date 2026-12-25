const LedgerTransaction = require("../models/LedgerTransaction");
const Order = require("../models/Order");
const Payout = require("../models/Payout");
const { getRazorpay } = require("../config/razorpay");
const { recordPayoutPaid, recordPayoutRejected, recordPayoutRequest, recordPurchase, recordRefund, trialBalance } = require("./ledgerService");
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
    recovered += 1;
  }
  return { checked: orders.length, recovered };
};

// The process can stop between saving a record and writing its ledger entry.
// Recording again is harmless, so write whatever is missing.
const repairLedger = async () => {
  const since = { $gt: new Date(Date.now() - 90 * DAY) };
  const [orders, payouts] = await Promise.all([
    Order.find({ status: "paid", paidAt: since }),
    Payout.find({ createdAt: since, amount: { $gt: 0 } }),
  ]);

  const expected = new Map();
  for (const order of orders) {
    for (const item of order.items.filter(({ price }) => price > 0)) {
      expected.set(`purchase:${order._id}:${item.course}`, () => recordPurchase(order, item, order.paidAt));
      if (item.refundedAt) expected.set(`refund:${order._id}:${item.course}`, () => recordRefund(order, item));
    }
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
  } catch (error) {
    // Without the gateway we can still check our own books.
    orders = { checked: 0, recovered: 0, error: error.message || "Razorpay could not be reached" };
  }
  const ledger = await repairLedger();
  const { balanced, debits, credits } = await trialBalance();
  return { ranAt: new Date(), orders, ledger, balanced, difference: debits - credits };
};
