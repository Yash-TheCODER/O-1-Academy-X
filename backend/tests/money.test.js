const assert = require("node:assert/strict");
const test = require("node:test");
const {
  ACCOUNTS, balanceOf, chargeEntries, disputeEntries, payoutEntries, purchaseEntries, refundEntries, whyNoDispute, whyNoPayout, whyNoRefund,
} = require("../shared/money.mjs");

// The rules on their own, without a database. finance.test.js covers them at work.

const totals = (entries) => {
  const accounts = {};
  for (const { account, side, amount } of entries) {
    accounts[account] ??= { account, debits: 0, credits: 0 };
    accounts[account][side === "debit" ? "debits" : "credits"] += amount;
  }
  return Object.fromEntries(Object.values(accounts).map((row) => [row.account, balanceOf(row)]));
};
const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const item = { price: 49999, instructor: "asha" };
const dispute = { amount: item.price, instructor: "asha" };
const payout = { amount: 39999, instructor: "asha" };
const teacher = ACCOUNTS.instructor("asha");

test("every event balances, in whole paise", () => {
  const events = [
    purchaseEntries(item), refundEntries(item), chargeEntries({ fee: 1000, tax: 180 }),
    ...["opened", "refunded", "rejected"].map((step) => disputeEntries(step, dispute)),
    ...["requested", "paid", "rejected"].map((step) => payoutEntries(step, payout)),
  ];
  for (const entries of events) {
    const sum = (side) => entries.filter((entry) => entry.side === side).reduce((total, { amount }) => total + amount, 0);
    assert.equal(sum("debit"), sum("credit"));
    assert.ok(entries.every(({ amount }) => Number.isInteger(amount)));
  }
});

test("a refund, and a dispute that the student wins, leave nothing behind", () => {
  const sale = purchaseEntries(item);
  for (const undone of [refundEntries(item), [...disputeEntries("opened", dispute), ...disputeEntries("refunded", dispute)]]) {
    assert.ok(Object.values(totals([...sale, ...undone])).every((balance) => balance === 0));
  }
});

test("a rejected dispute and a rejected payout put everything back", () => {
  const sale = purchaseEntries(item);
  const after = totals([
    ...sale, ...disputeEntries("opened", dispute), ...disputeEntries("rejected", dispute), ...payoutEntries("requested", payout), ...payoutEntries("rejected", payout),
  ]);
  assert.equal(after[teacher], totals(sale)[teacher]);
  assert.equal(after[ACCOUNTS.onHold], 0);
  assert.equal(after[ACCOUNTS.payoutsPending], 0);
});

test("the limits: 30 days and half the course, 120 days, and 100 rupees", () => {
  const halfway = { lessonsDone: 2, lessonsTotal: 4 };
  assert.equal(whyNoRefund({ paidAt: daysAgo(29), lessonsDone: 1, lessonsTotal: 4 }), null);
  assert.match(whyNoRefund({ paidAt: daysAgo(31) }), /30 days/);
  assert.match(whyNoRefund({ paidAt: daysAgo(1), ...halfway }), /half of the course/);
  assert.equal(whyNoDispute({ paidAt: daysAgo(119) }), null);
  assert.match(whyNoDispute({ paidAt: daysAgo(121) }), /120 days/);
  assert.equal(whyNoPayout(10000), null);
  assert.match(whyNoPayout(9999), /₹100/);
});
