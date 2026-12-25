const crypto = require("crypto");
const Course = require("../models/Course");
const Order = require("../models/Order");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { getRazorpay } = require("../config/razorpay");
const { completeOrder } = require("../services/enrollmentService");

const signatureMatches = (payload, secret, signature) => {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(payload).digest("hex"));
  const received = Buffer.from(String(signature || ""));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

exports.capturePayment = asyncHandler(async (req, res) => {
  const courseIds = [...new Set(req.body.courses)];
  const courses = await Course.find({ _id: { $in: courseIds }, status: "Published" }, "courseName price studentsEnrolled");
  if (courses.length !== courseIds.length) throw new ApiError(404, "One of these courses is no longer available");

  const owned = courses.find((course) => course.studentsEnrolled.some((id) => id.equals(req.user.id)));
  if (owned) throw new ApiError(409, `You are already enrolled in ${owned.courseName}`);

  const amount = courses.reduce((sum, course) => sum + course.price, 0);
  const draft = {
    user: req.user.id,
    amount,
    items: courses.map(({ _id, courseName, price }) => ({ course: _id, courseName, price })),
  };

  if (amount === 0) {
    await completeOrder(await Order.create(draft));
    return res.json({ success: true, enrolled: true, message: "You're enrolled" });
  }

  const payment = await getRazorpay().orders.create({
    amount: Math.round(amount * 100), // paise
    currency: "INR",
    receipt: crypto.randomUUID(),
  });
  await Order.create({ ...draft, razorpayOrderId: payment.id });

  res.json({ success: true, enrolled: false, message: payment });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!process.env.RAZORPAY_SECRET || !signatureMatches(`${orderId}|${paymentId}`, process.env.RAZORPAY_SECRET, signature)) {
    throw new ApiError(400, "We could not verify that payment");
  }

  const order = await Order.findOne({ razorpayOrderId: orderId, user: req.user.id });
  if (!order) throw new ApiError(404, "We could not find that order");

  await completeOrder(order, paymentId);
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
    if (order) await completeOrder(order, payment.id);
  }
  res.json({ success: true });
});

exports.getPurchaseHistory = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user.id, status: "paid" })
    .sort({ paidAt: -1 })
    .populate("items.course", "thumbnail")
    .lean();
  res.json({ success: true, data: orders });
});
