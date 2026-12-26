const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { app, api, request, connect, disconnect, reset, createUser, createCourse, stubRazorpay, signPayment } = require("./helpers");
const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Order = require("../models/Order");

before(() => connect("payments"));
after(disconnect);
beforeEach(reset);

const setup = async () => {
  const teacher = await createUser("Instructor");
  return {
    student: await createUser(),
    cheap: await createCourse(teacher, { courseName: "Cheap", price: 1 }),
    pricey: await createCourse(teacher, { courseName: "Pricey", price: 5000 }),
  };
};
const isEnrolled = (course, student) => Course.exists({ _id: course._id, studentsEnrolled: student.id });
const checkout = (student, courses) => api("post", "/payment/capturePayment").set(student.auth).send({ courses: courses.map((c) => c._id) });
const verify = (student, orderId, extra = {}) =>
  api("post", "/payment/verifyPayment").set(student.auth).send({
    razorpay_order_id: orderId, razorpay_payment_id: "pay_1", razorpay_signature: signPayment(orderId, "pay_1"), ...extra,
  });

test("checkout: a cart with several courses enrolls in all of them", async () => {
  const { student, cheap, pricey } = await setup();
  const orderId = stubRazorpay();
  const res = await checkout(student, [cheap, pricey]);
  assert.equal(res.body.message.amount, 500100); // paise
  assert.equal(await isEnrolled(cheap, student), null);

  assert.equal((await verify(student, orderId)).status, 200);
  assert.ok(await isEnrolled(cheap, student));
  assert.ok(await isEnrolled(pricey, student));

  const { body } = await api("get", "/payment/history").set(student.auth);
  assert.equal(body.data[0].amount, 500100);
  assert.equal(body.data[0].items.length, 2);
});

test("checkout: the order says which Razorpay account it belongs to, and never the secret", async () => {
  const student = await createUser();
  const course = await createCourse(await createUser("Instructor"));
  stubRazorpay();
  const { body } = await api("post", "/payment/capturePayment").set(student.auth).send({ courses: [course._id] });
  assert.equal(body.message.key, "rzp_test_key");
  assert.ok(!JSON.stringify(body).includes(process.env.RAZORPAY_SECRET));
});

test("checkout: paying for one course cannot unlock another", async () => {
  const { student, cheap, pricey } = await setup();
  const orderId = stubRazorpay();
  await checkout(student, [cheap]);
  await verify(student, orderId, { courses: [pricey._id] });
  assert.ok(await isEnrolled(cheap, student));
  assert.equal(await isEnrolled(pricey, student), null);
});

test("checkout: a forged signature is rejected", async () => {
  const { student, cheap } = await setup();
  const orderId = stubRazorpay();
  await checkout(student, [cheap]);
  const res = await verify(student, orderId, { razorpay_signature: "f".repeat(64) });
  assert.equal(res.status, 400);
  assert.equal(await isEnrolled(cheap, student), null);
});

test("checkout: verifying twice changes nothing", async () => {
  const { student, cheap } = await setup();
  const orderId = stubRazorpay();
  await checkout(student, [cheap]);
  await verify(student, orderId);
  assert.equal((await verify(student, orderId)).status, 200);
  assert.equal(await CourseProgress.countDocuments(), 1);
  assert.equal((await Course.findById(cheap._id)).studentsEnrolled.length, 1);
  assert.equal((await checkout(student, [cheap])).status, 409);
});

test("checkout: the same idempotency key returns the same order", async () => {
  const { student, cheap } = await setup();
  const send = () =>
    api("post", "/payment/capturePayment").set({ ...student.auth, "Idempotency-Key": "click-1" }).send({ courses: [cheap._id] });
  const first = stubRazorpay();
  await send();
  stubRazorpay();
  const again = await send();
  assert.equal(again.body.message.id, first);
  assert.equal(await Order.countDocuments(), 1);
});

test("checkout: free courses skip the payment provider", async () => {
  const { student, cheap } = await setup();
  await Course.updateOne({ _id: cheap._id }, { price: 0 });
  const res = await checkout(student, [cheap]);
  assert.equal(res.body.enrolled, true);
  assert.ok(await isEnrolled(cheap, student));
});

test("webhook: enrolls a student who closed the tab after paying", async () => {
  const { student, cheap } = await setup();
  const orderId = stubRazorpay();
  await checkout(student, [cheap]);

  const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_9", order_id: orderId } } } });
  const send = (signature) =>
    request(app).post("/api/v1/payment/webhook").set("Content-Type", "application/json").set("x-razorpay-signature", signature).send(body);

  assert.equal((await send("bad")).status, 400);
  assert.equal(await isEnrolled(cheap, student), null);
  assert.equal((await send(crypto.createHmac("sha256", "webhook_secret").update(body).digest("hex"))).status, 200);
  assert.ok(await isEnrolled(cheap, student));
  assert.equal((await Order.findOne()).status, "paid");
});
