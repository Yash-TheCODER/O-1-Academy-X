// The browser copy of backend/services/ledgerService.js. Same accounts, same rules, same shapes.

const DAY = 24 * 60 * 60 * 1000;
export const REFUND_WINDOW_DAYS = 30;
export const MIN_PAYOUT = 100 * 100;
const PLATFORM_FEE_PERCENT = 20;

export const instructorAccount = (id) => `instructor:${id}`;
const debit = (account, amount) => ({ account, side: "debit", amount });
const credit = (account, amount) => ({ account, side: "credit", amount });
const reverse = ({ account, side, amount }) => ({ account, side: side === "debit" ? "credit" : "debit", amount });

export const splitPayment = (amount) => {
  const instructor = Math.floor((amount * (100 - PLATFORM_FEE_PERCENT)) / 100);
  return { instructor, platform: amount - instructor };
};

// What the gateway keeps of a card payment: 2%, and 18% GST on that.
export const chargesFor = (amount) => {
  const fee = Math.round(amount * 0.02);
  return { fee, tax: Math.round(fee * 0.18) };
};
export const chargeEntries = (amount) => {
  const { fee, tax } = chargesFor(amount);
  return [debit("gateway_fees", fee), debit("gst_on_fees", tax), credit("gateway", fee + tax)];
};

export const purchaseEntries = ({ price, instructor }) => {
  const share = splitPayment(price);
  return [debit("gateway", price), credit(instructorAccount(instructor), share.instructor), credit("platform_fees", share.platform)];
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
    entries: purchaseEntries(item).map(reverse), createdAt: at, purchasedAt: order.paidAt,
  });

export const recordCharge = (ledger, order, amount, memo, at = new Date().toISOString()) =>
  post(ledger, { type: "charge", reference: `charge:${order._id}`, memo, entries: chargeEntries(amount), createdAt: at });

export const DISPUTE_STEPS = {
  opened: (shares, amount) => [...shares.map(reverse), credit("disputes_on_hold", amount)],
  refunded: (shares, amount) => [debit("disputes_on_hold", amount), credit("gateway", amount)],
  rejected: (shares, amount) => [debit("disputes_on_hold", amount), ...shares],
};
export const recordDispute = (ledger, dispute, step, at = new Date().toISOString()) =>
  post(ledger, {
    type: `dispute_${step}`, reference: `dispute:${dispute._id}:${step}`, memo: dispute.courseName,
    entries: DISPUTE_STEPS[step](purchaseEntries({ price: dispute.amount, instructor: dispute.instructor }).slice(1), dispute.amount),
    createdAt: at, purchasedAt: dispute.order.paidAt,
  });

const PAYOUT_STEPS = {
  requested: ["payout_request", (account, amount) => [debit(account, amount), credit("payouts_pending", amount)]],
  paid: ["payout_paid", (account, amount) => [debit("payouts_pending", amount), credit("gateway", amount)]],
  rejected: ["payout_rejected", (account, amount) => [debit("payouts_pending", amount), credit(account, amount)]],
};
export const recordPayout = (ledger, payout, step, at = new Date().toISOString()) => {
  const [type, entries] = PAYOUT_STEPS[step];
  const account = instructorAccount(payout.instructor._id);
  post(ledger, { type, memo: `${payout.instructor.firstName} ${payout.instructor.lastName}`, reference: `payout:${payout._id}:${step}`, entries: entries(account, payout.amount), createdAt: at });
};

const GROWS_WITH_DEBITS = ["gateway", "gateway_fees", "gst_on_fees"];
const accountTotals = (ledger) => {
  const totals = new Map();
  for (const { account, side, amount } of ledger.flatMap(({ entries }) => entries)) {
    const row = totals.get(account) ?? { account, debits: 0, credits: 0 };
    row[side === "debit" ? "debits" : "credits"] += amount;
    totals.set(account, row);
  }
  return [...totals.values()]
    .map((row) => ({ ...row, balance: GROWS_WITH_DEBITS.includes(row.account) ? row.debits - row.credits : row.credits - row.debits }))
    .sort((a, b) => a.account.localeCompare(b.account));
};

export const trialBalance = (ledger) => {
  const accounts = accountTotals(ledger);
  const debits = accounts.reduce((sum, row) => sum + row.debits, 0);
  const credits = accounts.reduce((sum, row) => sum + row.credits, 0);
  return { accounts, debits, credits, balanced: debits === credits };
};

export const instructorBalance = (ledger, instructorId) => {
  const balanceOf = (transactions) =>
    accountTotals(transactions).find(({ account }) => account === instructorAccount(instructorId))?.balance ?? 0;
  const cutoff = Date.now() - REFUND_WINDOW_DAYS * DAY;
  const balance = balanceOf(ledger);
  const onHold = balanceOf(ledger.filter(({ purchasedAt }) => purchasedAt && new Date(purchasedAt) > cutoff));
  return { balance, onHold, available: balance - onHold };
};

export const statementFor = (ledger, instructorId) => {
  const account = instructorAccount(instructorId);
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
    return { course: { _id: id, thumbnail: course.thumbnail }, courseName: course.courseName, instructor: course.instructor, price: course.price * 100 };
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
