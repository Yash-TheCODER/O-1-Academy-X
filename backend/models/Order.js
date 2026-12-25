const mongoose = require("mongoose");

// Written before the student pays. After payment we enroll them in what this order
// lists, never in what the browser sends, so a cheap payment cannot unlock other courses.
// Amounts are in paise.
const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    items: [
      {
        _id: false,
        course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
        instructor: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
        courseName: String, // kept so the receipt survives a deleted course
        price: { type: Number, required: true }, // price at the time of purchase
        refundedAt: Date,
      },
    ],
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    status: { type: String, enum: ["created", "paid"], default: "created" },
    // Sent by the browser once per checkout. A retried request gets the same order back.
    idempotencyKey: String,
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: String,
    gatewayFee: Number, // what Razorpay kept for this payment, without tax
    gatewayTax: Number, // GST on that fee
    paidAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, status: 1, paidAt: -1 });
orderSchema.index({ status: 1, createdAt: 1 });
orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });

module.exports = mongoose.model("Order", orderSchema);
