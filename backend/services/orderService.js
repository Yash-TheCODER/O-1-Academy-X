const crypto = require("crypto");
const Course = require("../models/Course");
const Dispute = require("../models/Dispute");
const Order = require("../models/Order");
const ApiError = require("../utils/ApiError");
const { getRazorpay } = require("../config/razorpay");
const { toPaise } = require("../shared/money.mjs");
const { fetchCharges, saveCharges } = require("./chargeService");
const { completeOrder } = require("./enrollmentService");

const signatureMatches = (payload, secret, signature) => {
  if (!secret) return false;
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(payload).digest("hex"));
  const received = Buffer.from(String(signature || ""));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

// The prices come from the database, never from the browser.
const itemsFor = async (userId, courseIds) => {
  const courses = await Course.find({ _id: { $in: courseIds }, status: "Published" }, "courseName price instructor studentsEnrolled");
  if (courses.length !== courseIds.length) throw new ApiError(404, "One of these courses is no longer available");

  const owned = courses.find((course) => course.studentsEnrolled.some((id) => id.equals(userId)));
  if (owned) throw new ApiError(409, `You are already enrolled in ${owned.courseName}`);

  return courses.map(({ _id, courseName, price, instructor }) => ({ course: _id, courseName, instructor, price: toPaise(price) }));
};

// Starts a checkout. The same key means the same click, such as a double submit or a retry
// after a timeout, and gets the same order back.
exports.createOrder = async ({ userId, courseIds, idempotencyKey }) => {
  const findRepeat = () => (idempotencyKey ? Order.findOne({ user: userId, idempotencyKey }) : null);
  const repeat = await findRepeat();
  if (repeat) return repeat;

  const items = await itemsFor(userId, [...new Set(courseIds)]);
  const draft = { user: userId, items, idempotencyKey, amount: items.reduce((sum, { price }) => sum + price, 0) };

  if (draft.amount === 0) {
    const order = await Order.create(draft);
    await completeOrder(order);
    return Order.findById(order._id);
  }

  const payment = await getRazorpay().orders.create({ amount: draft.amount, currency: "INR", receipt: crypto.randomUUID() });
  try {
    return await Order.create({ ...draft, razorpayOrderId: payment.id });
  } catch (error) {
    // Two copies of the request ran side by side and the other one won.
    if (error.code === 11000 && idempotencyKey) return findRepeat();
    throw error;
  }
};

// The browser says that the payment went through, and proves it with Razorpay's signature.
exports.confirmPayment = async ({ userId, orderId, paymentId, signature }) => {
  if (!signatureMatches(`${orderId}|${paymentId}`, process.env.RAZORPAY_SECRET, signature)) throw new ApiError(400, "We could not verify that payment");
  const order = await Order.findOne({ razorpayOrderId: orderId, user: userId });
  if (!order) throw new ApiError(404, "We could not find that order");
  await completeOrder(order, paymentId);
  await fetchCharges(order, paymentId);
};

// Razorpay says the same from its own servers, so a student who closes the tab right after
// paying is still enrolled.
exports.handleWebhook = async (rawBody, signature) => {
  if (!signatureMatches(rawBody, process.env.RAZORPAY_WEBHOOK_SECRET, signature)) throw new ApiError(400, "Invalid signature");
  const { event, payload } = JSON.parse(rawBody.toString());
  const payment = payload?.payment?.entity;
  if (event !== "payment.captured" || !payment?.order_id) return;
  const order = await Order.findOne({ razorpayOrderId: payment.order_id });
  if (!order) return;
  await completeOrder(order, payment.id);
  await saveCharges(order, payment);
};

exports.listPurchases = async (userId) => {
  const [orders, disputes] = await Promise.all([
    Order.find({ user: userId, status: "paid" }, "-gatewayFee -gatewayTax").sort({ paidAt: -1 }).populate("items.course", "thumbnail").lean(),
    Dispute.find({ user: userId }, "order course status reply").lean(),
  ]);
  const disputeOf = new Map(disputes.map(({ order, course, status, reply }) => [`${order}:${course}`, { status, reply }]));
  return orders.map((order) => ({ ...order, items: order.items.map((item) => ({ ...item, dispute: disputeOf.get(`${order._id}:${item.course?._id}`) })) }));
};
