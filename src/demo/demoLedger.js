import {
  ACCOUNTS, balanceOf, chargeEntries, disputeEntries, payoutEntries, purchaseEntries, refundCutoff, refundEntries, splitPayment, toPaise,
} from "../../backend/shared/money.mjs";

// The books of guest mode. The rules come from the server (backend/shared/money.mjs). This file
// keeps the entries in a list instead of a database.

const DAY = 24 * 60 * 60 * 1000;

// What the gateway keeps of a card payment: 2%, and 18% GST on that.
export const chargesFor = (amount) => {
  const fee = Math.round(amount * 0.02);
  return { fee, tax: Math.round(fee * 0.18) };
};

const post = (ledger, transaction) => {
  if (ledger.some(({ reference }) => reference === transaction.reference)) return;
  ledger.push({ _id: transaction.reference, createdAt: new Date().toISOString(), ...transaction });
};

export const recordPurchase = (ledger, order, item, at = new Date().toISOString()) =>
  post(ledger, {
    type: "purchase", reference: `purchase:${order._id}:${item.course._id}`, memo: item.courseName,
    entries: purchaseEntries(item), createdAt: at, purchasedAt: at,
  });

export const recordRefund = (ledger, order, item, at = new Date().toISOString()) =>
  post(ledger, {
    type: "refund", reference: `refund:${order._id}:${item.course._id}`, memo: item.courseName,
    entries: refundEntries(item), createdAt: at, purchasedAt: order.paidAt,
  });

export const recordCharge = (ledger, order, amount, memo, at = new Date().toISOString()) =>
  post(ledger, { type: "charge", reference: `charge:${order._id}`, memo, entries: chargeEntries(chargesFor(amount)), createdAt: at });

export const recordDispute = (ledger, dispute, step, at = new Date().toISOString()) =>
  post(ledger, {
    type: `dispute_${step}`, reference: `dispute:${dispute._id}:${step}`, memo: dispute.courseName,
    entries: disputeEntries(step, dispute),
    createdAt: at, purchasedAt: dispute.order.paidAt,
  });

const PAYOUT_TYPES = { requested: "payout_request", paid: "payout_paid", rejected: "payout_rejected" };
export const recordPayout = (ledger, payout, step, at = new Date().toISOString()) => {
  const { _id: instructor, firstName, lastName } = payout.instructor;
  post(ledger, {
    type: PAYOUT_TYPES[step], reference: `payout:${payout._id}:${step}`, memo: `${firstName} ${lastName}`,
    entries: payoutEntries(step, { amount: payout.amount, instructor }), createdAt: at,
  });
};

const accountTotals = (ledger) => {
  const totals = new Map();
  for (const { account, side, amount } of ledger.flatMap(({ entries }) => entries)) {
    const row = totals.get(account) ?? { account, debits: 0, credits: 0 };
    row[side === "debit" ? "debits" : "credits"] += amount;
    totals.set(account, row);
  }
  return [...totals.values()]
    .map((row) => ({ ...row, balance: balanceOf(row) }))
    .sort((a, b) => a.account.localeCompare(b.account));
};

export const trialBalance = (ledger) => {
  const accounts = accountTotals(ledger);
  const debits = accounts.reduce((sum, row) => sum + row.debits, 0);
  const credits = accounts.reduce((sum, row) => sum + row.credits, 0);
  return { accounts, debits, credits, balanced: debits === credits };
};

export const instructorBalance = (ledger, instructorId) => {
  const owed = (transactions) => accountTotals(transactions).find(({ account }) => account === ACCOUNTS.instructor(instructorId))?.balance ?? 0;
  const balance = owed(ledger);
  const onHold = owed(ledger.filter(({ purchasedAt }) => purchasedAt && new Date(purchasedAt) > refundCutoff()));
  return { balance, onHold, available: balance - onHold };
};

export const statementFor = (ledger, instructorId) => {
  const account = ACCOUNTS.instructor(instructorId);
  return ledger
    .filter(({ entries }) => entries.some((entry) => entry.account === account))
    .map(({ _id, type, memo, createdAt, entries }) => {
      const { side, amount } = entries.find((entry) => entry.account === account);
      return { _id, type, memo, createdAt, amount: side === "credit" ? amount : -amount };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

// Two months of sample activity: [days ago, course, how it ended].
const SAMPLE_SALES = [
  [58, "hash-maps"], [55, "express-apis"], [52, "two-pointers"], [49, "hash-maps"], [47, "express-apis"],
  [44, "react-state"], [41, "express-apis"], [38, "hash-maps"], [36, "two-pointers"], [34, "payments"], [33, "payments"],
  [32, "payments"], [27, "mongo-indexes"], [21, "payments"], [16, "hash-maps", "refunded"], [11, "system-design"],
  [8, "react-state"], [5, "payments"], [3, "express-apis"], [1, "mongo-indexes"],
];
// One student is unhappy with the React course bought eight days ago.
const DISPUTED_SALE = 16;

export const createSampleBooks = (courses, people, guestOrders, students) => {
  const ledger = [];
  const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
  const itemFor = (id) => {
    const course = courses.find(({ _id }) => _id === id);
    return { course: { _id: id, thumbnail: course.thumbnail }, courseName: course.courseName, instructor: course.instructor, price: toPaise(course.price) };
  };

  SAMPLE_SALES.forEach(([days, id, ending], i) => {
    const order = { _id: `sample-${i}`, paidAt: daysAgo(days) };
    recordPurchase(ledger, order, itemFor(id), order.paidAt);
    recordCharge(ledger, order, itemFor(id).price, itemFor(id).courseName, order.paidAt);
    if (ending === "refunded") recordRefund(ledger, order, itemFor(id), daysAgo(days - 2));
  });
  for (const order of guestOrders) {
    recordPurchase(ledger, order, order.items[0], order.paidAt);
    recordCharge(ledger, order, order.amount, order.items[0].courseName, order.paidAt);
  }

  const [disputedDays, disputedCourse] = SAMPLE_SALES[DISPUTED_SALE];
  const disputed = itemFor(disputedCourse);
  const dispute = {
    _id: "dispute-1", order: { _id: `sample-${DISPUTED_SALE}`, paidAt: daysAgo(disputedDays) }, course: disputedCourse, courseName: disputed.courseName,
    instructor: disputed.instructor, user: students.kabir, amount: disputed.price, reason: "not_as_described", status: "open", createdAt: daysAgo(2),
    message: "I expected a whole project, not short lessons.", facts: { lessonsDone: 1, lessonsTotal: 3, otherPayments: 0, daysAfterPurchase: disputedDays - 2 },
  };
  recordDispute(ledger, dispute, "opened", dispute.createdAt);

  // Sara was paid for her first five sales. Naina is waiting for hers to be approved.
  const share = (ids) => ids.reduce((sum, id) => sum + splitPayment(itemFor(id).price).instructor, 0);
  const paid = {
    _id: "payout-1", instructor: people.sara, status: "paid", bankReference: "UTR40281733", createdAt: daysAgo(15),
    amount: share(["hash-maps", "express-apis", "two-pointers"]),
  };
  const waiting = { _id: "payout-2", instructor: people.naina, status: "requested", createdAt: daysAgo(1), amount: share(["payments", "payments"]) };
  recordPayout(ledger, paid, "requested", daysAgo(15));
  recordPayout(ledger, paid, "paid", daysAgo(14));
  recordPayout(ledger, waiting, "requested", daysAgo(1));

  return {
    ledger,
    payouts: [waiting, paid],
    disputes: [dispute],
    // Paid at the gateway, but the student closed the tab before we heard about it. Reconciliation finds it.
    lostOrders: [{ _id: "sample-lost", items: [itemFor("payments")] }],
  };
};
