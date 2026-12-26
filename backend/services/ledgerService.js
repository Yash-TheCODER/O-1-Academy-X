const LedgerTransaction = require("../models/LedgerTransaction");
const {
  ACCOUNTS, balanceOf, chargeEntries, disputeEntries, payoutEntries, purchaseEntries, refundCutoff, refundEntries,
} = require("../shared/money.mjs");

// Writes the books and adds them up. Which accounts an event touches is decided in shared/money.mjs.

// Safe to call again for the same event: the unique reference returns the first record.
const post = async (transaction) => {
  const entries = transaction.entries.filter((entry) => entry.amount > 0);
  try {
    return await LedgerTransaction.create({ ...transaction, entries });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return LedgerTransaction.findOne({ reference: transaction.reference });
  }
};

const recordPurchase = (order, item, purchasedAt) =>
  post({
    type: "purchase",
    reference: `purchase:${order._id}:${item.course}`,
    entries: purchaseEntries(item),
    memo: item.courseName,
    actor: String(order.user),
    course: item.course,
    purchasedAt,
  });

const recordRefund = (order, item) =>
  post({
    type: "refund",
    reference: `refund:${order._id}:${item.course}`,
    entries: refundEntries(item),
    memo: item.courseName,
    actor: String(order.user),
    course: item.course,
    purchasedAt: order.paidAt,
  });

const recordCharge = (order) =>
  post({
    type: "charge",
    reference: `charge:${order._id}`,
    entries: chargeEntries({ fee: order.gatewayFee, tax: order.gatewayTax }),
    memo: order.items.map(({ courseName }) => courseName).join(", "),
    actor: "system",
  });

// `step` is opened, refunded or rejected.
const recordDispute = (step, dispute, order) =>
  post({
    type: `dispute_${step}`,
    reference: `dispute:${dispute._id}:${step}`,
    entries: disputeEntries(step, dispute),
    memo: dispute.courseName,
    actor: String(dispute.decidedBy ?? dispute.user),
    course: dispute.course,
    purchasedAt: order.paidAt,
  });

// `step` is requested, paid or rejected.
const PAYOUT_TYPES = { requested: "payout_request", paid: "payout_paid", rejected: "payout_rejected" };
const recordPayout = (step, payout, actor = String(payout.instructor)) =>
  post({
    type: PAYOUT_TYPES[step],
    reference: `payout:${payout._id}:${step}`,
    entries: payoutEntries(step, payout),
    memo: payout.instructorName,
    actor,
  });

const sumIf = (side) => ({ $sum: { $cond: [{ $eq: ["$entries.side", side] }, "$entries.amount", 0] } });

// Balances are always added up from the entries, so they cannot drift from the history.
const accountTotals = async (match = {}) => {
  const rows = await LedgerTransaction.aggregate([
    { $match: match },
    { $unwind: "$entries" },
    ...(match["entries.account"] ? [{ $match: { "entries.account": match["entries.account"] } }] : []),
    { $group: { _id: "$entries.account", debits: sumIf("debit"), credits: sumIf("credit") } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map(({ _id: account, debits, credits }) => ({ account, debits, credits, balance: balanceOf({ account, debits, credits }) }));
};

const trialBalance = async () => {
  const accounts = await accountTotals();
  const debits = accounts.reduce((sum, row) => sum + row.debits, 0);
  const credits = accounts.reduce((sum, row) => sum + row.credits, 0);
  return { accounts, debits, credits, balanced: debits === credits };
};

// Earnings stay on hold until the refund window closes, so a payout can never
// include money that may still have to go back to a student.
const instructorBalance = async (instructorId) => {
  const account = ACCOUNTS.instructor(instructorId);
  const [[all], [recent]] = await Promise.all([
    accountTotals({ "entries.account": account }),
    accountTotals({ "entries.account": account, purchasedAt: { $gt: refundCutoff() } }),
  ]);
  const balance = all?.balance ?? 0;
  const onHold = recent?.balance ?? 0;
  return { balance, onHold, available: balance - onHold };
};

module.exports = { recordPurchase, recordRefund, recordCharge, recordDispute, recordPayout, trialBalance, instructorBalance };
