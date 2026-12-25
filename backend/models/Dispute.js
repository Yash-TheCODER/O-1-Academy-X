const mongoose = require("mongoose");

// A student says that something is wrong with a purchase. The money is put on hold until
// the finance team decides.
const disputeSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    courseName: String,
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    amount: { type: Number, required: true }, // paise
    reason: { type: String, enum: ["not_as_described", "not_delivered", "charged_twice", "not_mine"], required: true },
    message: String,
    status: { type: String, enum: ["open", "refunding", "refunded", "rejected"], default: "open" },
    reply: String,
    decidedBy: String,
    decidedAt: Date,
  },
  { timestamps: true }
);

// A purchase can be disputed once. Two clicks at the same moment cannot open two.
disputeSchema.index({ order: 1, course: 1 }, { unique: true });
disputeSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Dispute", disputeSchema);
