const mongoose = require("mongoose");

const payoutSchema = new mongoose.Schema(
  {
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    instructorName: String, // shown in the journal, even after the account is gone
    amount: { type: Number, required: true, default: 0 }, // paise
    status: { type: String, enum: ["requested", "paid", "rejected"], default: "requested" },
    bankReference: String, // UTR of the bank transfer
    history: [{ _id: false, status: String, by: String, at: { type: Date, default: Date.now }, note: String }],
  },
  { timestamps: true }
);

// One open request per instructor. This doubles as a lock: two requests sent
// at the same moment cannot both withdraw the same balance.
payoutSchema.index({ instructor: 1 }, { unique: true, partialFilterExpression: { status: "requested" } });
payoutSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Payout", payoutSchema);
