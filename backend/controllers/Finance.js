const LedgerTransaction = require("../models/LedgerTransaction");
const Payout = require("../models/Payout");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const { ACCOUNTS } = require("../shared/money.mjs");
const { instructorBalance, trialBalance } = require("../services/ledgerService");
const assistant = require("../services/assistantService");
const { disputeFacts, listDisputes, settleDispute } = require("../services/disputeService");
const { requestPayout, settlePayout } = require("../services/payoutService");
const { reconcile } = require("../services/reconciliationService");

const PAGE_SIZE = 25;

exports.getEarnings = asyncHandler(async (req, res) => {
  const account = ACCOUNTS.instructor(req.user.id);
  const [balance, payouts, transactions] = await Promise.all([
    instructorBalance(req.user.id),
    Payout.find({ instructor: req.user.id }).sort({ createdAt: -1 }).limit(20).lean(),
    LedgerTransaction.find({ "entries.account": account }).sort({ createdAt: -1, _id: -1 }).limit(50).lean(),
  ]);
  const statement = transactions.map(({ _id, type, memo, createdAt, entries }) => {
    const { side, amount } = entries.find((entry) => entry.account === account);
    return { _id, type, memo, createdAt, amount: side === "credit" ? amount : -amount };
  });
  res.json({ success: true, data: { ...balance, payouts, statement } });
});

exports.createPayout = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, message: "Payout requested", data: await requestPayout(req.user.id) });
});

// Shows people's names instead of ids for the "instructor:<id>" accounts.
const accountNames = async (accounts) => {
  const ids = [...new Set(accounts)].filter((account) => account.startsWith("instructor:")).map((account) => account.split(":")[1]);
  const users = await User.find({ _id: { $in: ids } }, "firstName lastName").lean();
  return Object.fromEntries(users.map((user) => [ACCOUNTS.instructor(user._id), `${user.firstName} ${user.lastName}`]));
};

exports.getOverview = asyncHandler(async (req, res) => {
  const [balance, payouts] = await Promise.all([
    trialBalance(),
    Payout.find({ amount: { $gt: 0 } }).sort({ status: -1, createdAt: -1 }).limit(50).populate("instructor", "firstName lastName").lean(),
  ]);
  res.json({ success: true, data: { ...balance, payouts, names: await accountNames(balance.accounts.map(({ account }) => account)) } });
});

exports.getJournal = asyncHandler(async (req, res) => {
  const { page } = req.query;
  const [transactions, total] = await Promise.all([
    LedgerTransaction.find({}).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    LedgerTransaction.estimatedDocumentCount(),
  ]);
  const names = await accountNames(transactions.flatMap(({ entries }) => entries.map(({ account }) => account)));
  res.json({ success: true, data: transactions, names, pagination: { page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) } });
});

exports.settlePayout = asyncHandler(async (req, res) => {
  const payout = await settlePayout({ ...req.body, adminId: req.user.id });
  res.json({ success: true, message: payout.status === "paid" ? "Payout marked as paid" : "Payout returned to the instructor", data: payout });
});

exports.runReconciliation = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await reconcile() });
});

exports.getDisputes = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listDisputes() });
});

exports.draftDisputeReply = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await assistant.adviseOnDispute(await disputeFacts(req.body.disputeId)) });
});

exports.settleDispute = asyncHandler(async (req, res) => {
  const { status } = await settleDispute({ ...req.body, adminId: req.user.id });
  res.json({ success: true, message: status === "refunded" ? "Refunded to the student" : "Closed. The money is back with the instructor" });
});
