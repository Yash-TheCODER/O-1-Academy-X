const asyncHandler = require("../utils/asyncHandler");
const { openDispute } = require("../services/disputeService");
const { confirmPayment, createOrder, handleWebhook, listPurchases } = require("../services/orderService");
const { refundCourse } = require("../services/refundService");

exports.capturePayment = asyncHandler(async (req, res) => {
  const order = await createOrder({ userId: req.user.id, courseIds: req.body.courses, idempotencyKey: req.get("Idempotency-Key")?.slice(0, 100) });
  // The key id is public. Sending it along means that the site always opens the same Razorpay
  // account, live or test, that the order was made in.
  const payment = { id: order.razorpayOrderId, amount: order.amount, currency: order.currency, key: process.env.RAZORPAY_KEY };
  res.json({ success: true, enrolled: order.status === "paid", message: payment });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  await confirmPayment({ userId: req.user.id, orderId, paymentId, signature });
  res.json({ success: true, message: "Payment verified" });
});

// req.body is the raw buffer here (see app.js), because the signature covers the exact bytes.
exports.razorpayWebhook = asyncHandler(async (req, res) => {
  await handleWebhook(req.body, req.get("x-razorpay-signature"));
  res.json({ success: true });
});

exports.getPurchaseHistory = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listPurchases(req.user.id) });
});

exports.refundPurchase = asyncHandler(async (req, res) => {
  await refundCourse({ ...req.body, userId: req.user.id });
  res.json({ success: true, message: "Refund started. It usually reaches your account in 5 to 7 days" });
});

exports.reportProblem = asyncHandler(async (req, res) => {
  await openDispute({ ...req.body, userId: req.user.id });
  res.status(201).json({ success: true, message: "We are looking into it. The money is on hold until we decide" });
});
