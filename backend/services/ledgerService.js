const LedgerTransaction = require("../models/LedgerTransaction");
const { splitPayment } = require("../utils/money");

// Chart of accounts. Assets grow with debits. Everything else grows with credits.
const ACCOUNTS = {
  gateway: "gateway", // asset: money Razorpay has collected for us
  platformFees: "platform_fees", // income: our share of each sale
  payoutsPending: "payouts_pending", // liability: requested by instructors, not sent yet
  instructor: (id) => `instructor:${id}`, // liability: what we owe one instructor
};
const isAsset = (account) => account === ACCOUNTS.gateway;

const REFUND_WINDOW_DAYS = 30;
const refundCutoff = () => new Date(Date.now() - REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000);

const debit = (account, amount) => ({ account, side: "debit", amount });
const credit = (account, amount) => ({ account, side: "credit", amount });
const reverse = ({ account, side, amount }) => ({ account, side: side === "debit" ? "credit" : "debit", amount });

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

const purchaseEntries = ({ price, instructor }) => {
  const share = splitPayment(price);
  return [
    debit(ACCOUNTS.gateway, price),
    credit(ACCOUNTS.instructor(instructor), share.instructor),
    credit(ACCOUNTS.platformFees, share.platform),
  ];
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
    entries: purchaseEntries(item).map(reverse),
    memo: item.courseName,
    actor: String(order.user),
    course: item.course,
    purchasedAt: order.paidAt,
  });

const recordPayoutRequest = (payout) =>
  post({
    type: "payout_request",
    reference: `payout:${payout._id}:requested`,
    entries: [debit(ACCOUNTS.instructor(payout.instructor), payout.amount), credit(ACCOUNTS.payoutsPending, payout.amount)],
    memo: payout.instructorName,
    actor: String(payout.instructor),
  });

const recordPayoutPaid = (payout, actor) =>
  post({
    type: "payout_paid",
    reference: `payout:${payout._id}:paid`,
    entries: [debit(ACCOUNTS.payoutsPending, payout.amount), credit(ACCOUNTS.gateway, payout.amount)],
    memo: payout.instructorName,
    actor,
  });

const recordPayoutRejected = (payout, actor) =>
  post({
    type: "payout_rejected",
    reference: `payout:${payout._id}:rejected`,
    entries: [debit(ACCOUNTS.payoutsPending, payout.amount), credit(ACCOUNTS.instructor(payout.instructor), payout.amount)],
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
  return rows.map(({ _id, debits, credits }) => ({
    account: _id,
    debits,
    credits,
    balance: isAsset(_id) ? debits - credits : credits - debits,
  }));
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

module.exports = {
  ACCOUNTS, REFUND_WINDOW_DAYS, refundCutoff,
  recordPurchase, recordRefund, recordPayoutRequest, recordPayoutPaid, recordPayoutRejected,
  trialBalance, instructorBalance,
};
