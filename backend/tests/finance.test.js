const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { api, connect, disconnect, reset, createUser, createCourse, stubRazorpay, stubRefunds, signPayment } = require("./helpers");
const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const LedgerTransaction = require("../models/LedgerTransaction");
const Order = require("../models/Order");
const { getRazorpay } = require("../config/razorpay");
const { splitPayment } = require("../shared/money.mjs");
const { trialBalance, instructorBalance } = require("../services/ledgerService");

const DAY = 24 * 60 * 60 * 1000;

before(() => connect("finance"));
after(disconnect);
beforeEach(reset);

const buy = async (student, course, charges) => {
  const orderId = stubRazorpay(charges);
  await api("post", "/payment/capturePayment").set(student.auth).send({ courses: [course._id] });
  await api("post", "/payment/verifyPayment").set(student.auth)
    .send({ razorpay_order_id: orderId, razorpay_payment_id: "pay_1", razorpay_signature: signPayment(orderId, "pay_1") });
  return Order.findOne({ razorpayOrderId: orderId });
};
// Moves a sale into the past. Goes around the model on purpose: the model refuses changes.
const age = async (order, days) => {
  const past = new Date(Date.now() - days * DAY);
  await Order.collection.updateOne({ _id: order._id }, { $set: { paidAt: past } });
  await LedgerTransaction.collection.updateMany({ reference: new RegExp(`^purchase:${order._id}`) }, { $set: { purchasedAt: past } });
};
const setup = async (price = 499) => {
  const teacher = await createUser("Instructor");
  return { teacher, student: await createUser(), admin: await createUser("Admin"), course: await createCourse(teacher, { price }) };
};
const refund = (student, order, course) => api("post", "/payment/refund").set(student.auth).send({ orderId: order._id, courseId: course._id });

test("split: never loses or creates a paisa", () => {
  for (let amount = 1; amount <= 5000; amount++) {
    const { instructor, platform } = splitPayment(amount);
    assert.equal(instructor + platform, amount);
    assert.ok(Number.isInteger(instructor) && instructor >= 0 && platform >= 0);
  }
});

test("purchase: is recorded once, balanced, and split 80/20", async () => {
  const { teacher, student, course } = await setup(499);
  const order = await buy(student, course);
  await api("post", "/payment/verifyPayment").set(student.auth) // the browser retries
    .send({ razorpay_order_id: order.razorpayOrderId, razorpay_payment_id: "pay_1", razorpay_signature: signPayment(order.razorpayOrderId, "pay_1") });

  assert.equal(await LedgerTransaction.countDocuments(), 1);
  const { accounts, balanced } = await trialBalance();
  assert.ok(balanced);
  assert.deepEqual(Object.fromEntries(accounts.map((row) => [row.account, row.balance])), {
    gateway: 49900, [`instructor:${teacher.id}`]: 39920, platform_fees: 9980,
  });
});

test("ledger: rejects unbalanced entries and any later change", async () => {
  const unbalanced = { type: "purchase", reference: "x", actor: "system", entries: [{ account: "a", side: "debit", amount: 5 }, { account: "b", side: "credit", amount: 4 }] };
  await assert.rejects(LedgerTransaction.create(unbalanced), /must be equal/);
  unbalanced.entries[1].amount = 5;
  const saved = await LedgerTransaction.create(unbalanced);
  await assert.rejects(LedgerTransaction.updateOne({ _id: saved._id }, { memo: "edited" }), /cannot be changed/);
  await assert.rejects(LedgerTransaction.deleteOne({ _id: saved._id }), /cannot be changed/);
  saved.memo = "edited";
  await assert.rejects(saved.save(), /cannot be changed/);
});

test("refund: returns the money, removes access and zeroes the books", async () => {
  const { teacher, student, course } = await setup();
  const gateway = stubRefunds();
  const order = await buy(student, course);
  assert.equal((await refund(student, order, course)).status, 200);

  assert.equal(gateway.refunds[0].amount, 49900);
  assert.equal(await Course.exists({ _id: course._id, studentsEnrolled: student.id }), null);
  assert.equal(await CourseProgress.countDocuments(), 0);
  assert.equal((await instructorBalance(teacher.id)).balance, 0);
  assert.ok((await trialBalance()).balanced);
  assert.equal((await refund(student, order, course)).status, 409);
  assert.equal(gateway.refunds.length, 1);
});

test("refund: two clicks at once refund once", async () => {
  const { student, course } = await setup();
  const gateway = stubRefunds();
  const order = await buy(student, course);
  const statuses = (await Promise.all([refund(student, order, course), refund(student, order, course)])).map((res) => res.status).sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(gateway.refunds.length, 1);
});

test("refund: a retry after a dropped connection does not pay twice", async () => {
  const { student, course } = await setup();
  const gateway = stubRefunds();
  const order = await buy(student, course);
  gateway.failNext = "after";
  assert.equal((await refund(student, order, course)).status, 502);
  assert.equal((await refund(student, order, course)).status, 200);
  assert.equal(gateway.refunds.length, 1);
});

test("refund: not after the window, not after half the course, not for someone else", async () => {
  const { student, course } = await setup();
  stubRefunds();
  const order = await buy(student, course);
  assert.equal((await refund(await createUser(), order, course)).status, 404);

  const { courseContent } = await Course.findById(course._id).populate("courseContent");
  await CourseProgress.updateOne({ courseID: course._id }, { completedVideos: [courseContent[0].subSection[0]] }); // 1 of 2
  assert.match((await refund(student, order, course)).body.message, /half of the course/);

  await CourseProgress.updateOne({ courseID: course._id }, { completedVideos: [] });
  await age(order, 31);
  assert.match((await refund(student, order, course)).body.message, /30 days/);
});

test("payout: only money past the refund window can be withdrawn, and only once", async () => {
  const { teacher, admin, student, course } = await setup();
  const old = await buy(student, course);
  await buy(await createUser(), course);
  assert.equal((await api("post", "/finance/payouts").set(teacher.auth)).status, 400);

  await age(old, 40);
  assert.deepEqual(await instructorBalance(teacher.id), { balance: 79840, onHold: 39920, available: 39920 });

  const results = await Promise.all([1, 2, 3].map(() => api("post", "/finance/payouts").set(teacher.auth)));
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409, 409]);
  const payout = results.find((res) => res.status === 201).body.data;
  assert.equal(payout.amount, 39920);

  const settle = (auth, body) => api("post", "/finance/payouts/settle").set(auth).send({ payoutId: payout._id, ...body });
  assert.equal((await settle(teacher.auth, { decision: "paid", bankReference: "UTR1" })).status, 403);
  assert.equal((await settle(admin.auth, { decision: "paid" })).status, 400);
  assert.equal((await settle(admin.auth, { decision: "paid", bankReference: "UTR1" })).status, 200);
  assert.equal((await settle(admin.auth, { decision: "rejected" })).status, 409);

  const { body } = await api("get", "/finance/earnings").set(teacher.auth);
  assert.equal(body.data.available, 0);
  assert.equal(body.data.onHold, 39920);
  assert.equal(body.data.statement.length, 3);
  assert.ok((await trialBalance()).balanced);
});

test("payout: a rejected request returns to the balance", async () => {
  const { teacher, admin, student, course } = await setup();
  await age(await buy(student, course), 40);
  const { body } = await api("post", "/finance/payouts").set(teacher.auth);
  assert.equal((await instructorBalance(teacher.id)).available, 0);
  await api("post", "/finance/payouts/settle").set(admin.auth).send({ payoutId: body.data._id, decision: "rejected", note: "Wrong account" });
  assert.equal((await instructorBalance(teacher.id)).available, 39920);
});

test("reconcile: finds a payment we never heard about and repairs missing entries", async () => {
  const { admin, student, course } = await setup();
  const paid = await buy(await createUser(), course);
  await LedgerTransaction.collection.deleteMany({}); // the process died before the ledger write

  const lostId = stubRazorpay();
  await api("post", "/payment/capturePayment").set(student.auth).send({ courses: [course._id] });
  await Order.collection.updateOne({ razorpayOrderId: lostId }, { $set: { createdAt: new Date(Date.now() - 60 * 60 * 1000) } });
  getRazorpay().orders.fetchPayments = async () => ({ items: [{ id: "pay_failed", status: "failed" }, { id: "pay_lost", status: "captured" }] });

  const run = async () => (await api("post", "/finance/reconcile").set(admin.auth)).body.data;
  const first = await run();
  assert.deepEqual(first.orders, { checked: 1, recovered: 1 });
  assert.equal(first.ledger.repaired, 1);
  assert.ok(first.balanced);
  assert.ok(await Course.exists({ _id: course._id, studentsEnrolled: student.id }));
  assert.ok(await LedgerTransaction.exists({ reference: `purchase:${paid._id}:${course._id}` }));

  assert.equal((await run()).ledger.repaired, 0);
});

const report = (student, order, course, reason = "not_as_described") =>
  api("post", "/payment/dispute").set(student.auth).send({ orderId: order._id, courseId: course._id, reason, message: "It is very short" });
const balances = async () => Object.fromEntries((await trialBalance()).accounts.map(({ account, balance }) => [account, balance]));

test("charges: the gateway's fee and its GST are booked once, and the platform pays them", async () => {
  const { teacher, student, admin, course } = await setup(500);
  const order = await buy(student, course, { fee: 1180, tax: 180 });
  assert.deepEqual(await balances(), { gateway: 48820, gateway_fees: 1000, gst_on_fees: 180, [`instructor:${teacher.id}`]: 40000, platform_fees: 10000 });

  // The fee was not known yet when this student paid. Reconciliation asks again.
  await buy(await createUser(), course);
  getRazorpay().payments.fetch = async () => ({ fee: 1180, tax: 180 });
  await api("post", "/finance/reconcile").set(admin.auth);
  await api("post", "/finance/reconcile").set(admin.auth);
  assert.equal(await LedgerTransaction.countDocuments({ type: "charge" }), 2);
  assert.ok((await trialBalance()).balanced);
  assert.ok(!JSON.stringify((await api("get", "/payment/history").set(student.auth)).body).includes("gatewayFee"), "students do not see our costs");
  assert.ok(order);
});

test("dispute: holds the money, and a refund returns it exactly once", async () => {
  const { teacher, student, admin, course } = await setup(500);
  const gateway = stubRefunds();
  const order = await buy(student, course);
  assert.equal((await report(await createUser(), order, course)).status, 404);
  const reports = await Promise.all([report(student, order, course), report(student, order, course)]);
  assert.deepEqual(reports.map(({ status }) => status).sort(), [201, 409]);
  assert.deepEqual(await balances(), { disputes_on_hold: 50000, gateway: 50000, [`instructor:${teacher.id}`]: 0, platform_fees: 0 });
  assert.equal((await refund(student, order, course)).status, 409, "not while it is disputed");

  const { body } = await api("get", "/finance/disputes").set(admin.auth);
  assert.deepEqual(body.data[0].facts, { lessonsDone: 0, lessonsTotal: 2, otherPayments: 0, daysAfterPurchase: 0 });
  const settle = (auth) => api("post", "/finance/disputes/settle").set(auth).send({ disputeId: body.data[0]._id, decision: "refund", reply: "Sorry about that" });
  assert.equal((await settle(student.auth)).status, 403);

  gateway.failNext = "after"; // the refund went through, but the answer got lost
  assert.equal((await settle(admin.auth)).status, 502);
  const statuses = (await Promise.all([settle(admin.auth), settle(admin.auth)])).map(({ status }) => status);
  assert.ok(statuses.includes(200));
  assert.equal(gateway.refunds.length, 1);
  assert.equal(await Course.exists({ _id: course._id, studentsEnrolled: student.id }), null);
  assert.deepEqual(await balances(), { disputes_on_hold: 0, gateway: 0, [`instructor:${teacher.id}`]: 0, platform_fees: 0 });

  const history = (await api("get", "/payment/history").set(student.auth)).body.data;
  assert.deepEqual(history[0].items[0].dispute, { status: "refunded", reply: "Sorry about that" });
  assert.equal((await api("post", "/finance/reconcile").set(admin.auth)).body.data.ledger.repaired, 0, "it is not booked as a refund as well");
});

test("dispute: rejecting gives the money back to both shares, and lost entries are repaired", async () => {
  const { teacher, student, admin, course } = await setup(500);
  await report(student, await buy(student, course), course, "charged_twice");
  const [dispute] = (await api("get", "/finance/disputes").set(admin.auth)).body.data;
  const settle = (decision) => api("post", "/finance/disputes/settle").set(admin.auth).send({ disputeId: dispute._id, decision, reply: "There is one payment" });
  assert.equal((await settle("reject")).status, 200);
  assert.equal((await settle("refund")).status, 409);
  const after = { disputes_on_hold: 0, gateway: 50000, [`instructor:${teacher.id}`]: 40000, platform_fees: 10000 };
  assert.deepEqual(await balances(), after);
  assert.ok(await Course.exists({ _id: course._id, studentsEnrolled: student.id }));

  await LedgerTransaction.collection.deleteMany({ type: /^dispute/ });
  assert.equal((await api("post", "/finance/reconcile").set(admin.auth)).body.data.ledger.repaired, 2);
  assert.deepEqual(await balances(), after);
});

test("assistant: drafts a reply for the finance team without a key", async () => {
  const { student, admin, course } = await setup(500);
  await report(student, await buy(student, course), course);
  const [dispute] = (await api("get", "/finance/disputes").set(admin.auth)).body.data;
  assert.equal((await api("post", "/finance/disputes/draft").set(student.auth).send({ disputeId: dispute._id })).status, 403);
  const { data } = (await api("post", "/finance/disputes/draft").set(admin.auth).send({ disputeId: dispute._id })).body;
  assert.deepEqual([data.source, data.decision], ["rules", "refund"]);
  assert.match(data.reply, /^Hi Test,.*₹500/);
});

test("the books are only visible to admins", async () => {
  const { teacher, student, admin } = await setup();
  for (const path of ["/finance/overview", "/finance/journal", "/finance/disputes"]) {
    assert.equal((await api("get", path).set(student.auth)).status, 403);
    assert.equal((await api("get", path).set(teacher.auth)).status, 403);
    assert.equal((await api("get", path).set(admin.auth)).status, 200);
  }
});
