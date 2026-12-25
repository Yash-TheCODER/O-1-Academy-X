const mongoose = require("mongoose");

// Written before the student pays. After payment we enroll them in what this order
// lists, never in what the browser sends, so a cheap payment cannot unlock other courses.
const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    items: [
      {
        _id: false,
        course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
        courseName: String, // kept so the receipt survives a deleted course
        price: { type: Number, required: true }, // price at the time of purchase
      },
    ],
    amount: { type: Number, required: true }, // rupees
    status: { type: String, enum: ["created", "paid"], default: "created" },
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: String,
    paidAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, status: 1, paidAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
