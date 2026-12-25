const mongoose = require("mongoose");

const refundSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    amount: { type: Number, required: true }, // paise
    status: { type: String, enum: ["pending", "processed", "failed"], default: "pending" },
    lockedAt: { type: Date, default: Date.now }, // when a request last started working on it
    razorpayRefundId: String,
    failure: String,
  },
  { timestamps: true }
);

// At most one refund can exist per purchased course.
refundSchema.index({ order: 1, course: 1 }, { unique: true });

module.exports = mongoose.model("Refund", refundSchema);
