const crypto = require("crypto");
const Course = require("../models/Course");
const Dispute = require("../models/Dispute");
const Order = require("../models/Order");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { getRazorpay } = require("../config/razorpay");
const { fetchCharges, saveCharges } = require("../services/chargeService");
const { openDispute } = require("../services/disputeService");
const { completeOrder } = require("../services/enrollmentService");
const { refundCourse } = require("../services/refundService");
const { toPaise } = require("../utils/money");

const signatureMatches = (payload, secret, signature) => {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(payload).digest("hex"));
  const received = Buffer.from(String(signature || ""));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

// The key id is public. Sending it along means that the site always opens the same Razorpay
// account, live or test, that the order was made in.
const paymentFor = (order) => ({ id: order.razorpayOrderId, amount: order.amount, currency: order.currency, key: process.env.RAZORPAY_KEY });

exports.capturePayment = asyncHandler(async (req, res) => {
  const user = req.user.id;
  const idempotencyKey = req.get("Idempotency-Key")?.slice(0, 100);

  // The same key means the same click: a double submit or a retry after a timeout.
  const repeat = idempotencyKey && (await Order.findOne({ user, idempotencyKey }));
  if (repeat) return res.json({ success: true, enrolled: repeat.status === "paid", message: paymentFor(repeat) });

  const courseIds = [...new Set(req.body.courses)];
  const courses = await Course.find({ _id: { $in: courseIds }, status: "Published" }, "courseName price instructor studentsEnrolled");
  if (courses.length !== courseIds.length) throw new ApiError(404, "One of these courses is no longer available");

  const owned = courses.find((course) => course.studentsEnrolled.some((id) => id.equals(user)));
  if (owned) throw new ApiError(409, `You are already enrolled in ${owned.courseName}`);

  const items = courses.map(({ _id, courseName, price, instructor }) => ({ course: _id, courseName, instructor, price: toPaise(price) }));
  const draft = { user, items, idempotencyKey, amount: items.reduce((sum, item) => sum + item.price, 0) };

  if (draft.amount === 0) {
    await completeOrder(await Order.create(draft));
    return res.json({ success: true, enrolled: true, message: "You're enrolled" });
  }

  const payment = await getRazorpay().orders.create({ amount: draft.amount, currency: "INR", receipt: crypto.randomUUID() });
  const order = await Order.create({ ...draft, razorpayOrderId: payment.id }).catch((error) => {
    // Two copies of the request ran side by side and the other one won.
    if (error.code === 11000 && idempotencyKey) return Order.findOne({ user, idempotencyKey });
    throw error;
  });

  res.json({ success: true, enrolled: false, message: paymentFor(order) });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!process.env.RAZORPAY_SECRET || !signatureMatches(`${orderId}|${paymentId}`, process.env.RAZORPAY_SECRET, signature)) {
    throw new ApiError(400, "We could not verify that payment");
  }

  const order = await Order.findOne({ razorpayOrderId: orderId, user: req.user.id });
  if (!order) throw new ApiError(404, "We could not find that order");

  await completeOrder(order, paymentId);
  await fetchCharges(order, paymentId);
  res.json({ success: true, message: "Payment verified" });
});

// Razorpay calls this from its own servers, so a student who closes the tab
// right after paying is still enrolled. req.body is the raw buffer here (see app.js).
exports.razorpayWebhook = asyncHandler(async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signatureMatches(req.body, secret, req.get("x-razorpay-signature"))) throw new ApiError(400, "Invalid signature");

  const event = JSON.parse(req.body.toString());
  const payment = event.payload?.payment?.entity;
  if (event.event === "payment.captured" && payment?.order_id) {
    const order = await Order.findOne({ razorpayOrderId: payment.order_id });
    if (order) {
      await completeOrder(order, payment.id);
      await saveCharges(order, payment);
    }
  }
  res.json({ success: true });
});

exports.getPurchaseHistory = asyncHandler(async (req, res) => {
  const [orders, disputes] = await Promise.all([
    Order.find({ user: req.user.id, status: "paid" }, "-gatewayFee -gatewayTax").sort({ paidAt: -1 }).populate("items.course", "thumbnail").lean(),
    Dispute.find({ user: req.user.id }, "order course status reply").lean(),
  ]);
  const disputeOf = new Map(disputes.map(({ order, course, status, reply }) => [`${order}:${course}`, { status, reply }]));
  const data = orders.map((order) => ({ ...order, items: order.items.map((item) => ({ ...item, dispute: disputeOf.get(`${order._id}:${item.course?._id}`) })) }));
  res.json({ success: true, data });
});

exports.refundPurchase = asyncHandler(async (req, res) => {
  await refundCourse({ ...req.body, userId: req.user.id });
  res.json({ success: true, message: "Refund started. It usually reaches your account in 5 to 7 days" });
});

exports.reportProblem = asyncHandler(async (req, res) => {
  await openDispute({ ...req.body, userId: req.user.id });
  res.status(201).json({ success: true, message: "We are looking into it. The money is on hold until we decide" });
});
