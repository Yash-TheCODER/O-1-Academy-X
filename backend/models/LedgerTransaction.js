const mongoose = require("mongoose");
const { isBalanced } = require("../core/ledger.mjs");

const entrySchema = new mongoose.Schema(
  {
    account: { type: String, required: true },
    side: { type: String, enum: ["debit", "credit"], required: true },
    amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: "Amounts are whole paise" } },
  },
  { _id: false }
);

// One movement of money, as a double-entry journal entry. All sides live in one document,
// so MongoDB writes them together or not at all, with no multi-document transaction needed.
const ledgerTransactionSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    // Whose books this belongs to on the payments platform. Empty for the course marketplace.
    merchantId: { type: String, default: null },
    paymentId: String,
    // Names the real-world event, for example "purchase:<order>:<course>". It is unique,
    // so recording the same event twice is impossible however often a webhook repeats.
    reference: { type: String, required: true, unique: true },
    entries: {
      type: [entrySchema],
      validate: {
        validator: isBalanced,
        message: "Debits and credits must be equal",
      },
    },
    memo: String,
    actor: { type: String, default: "system" }, // a user id, or "system"
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course" },
    purchasedAt: Date, // on purchases and their refunds: decides when earnings stop being on hold
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ledgerTransactionSchema.index({ "entries.account": 1, createdAt: -1 });
ledgerTransactionSchema.index({ merchantId: 1, createdAt: -1 });
ledgerTransactionSchema.index({ paymentId: 1 }, { sparse: true });

// The ledger is append-only. A mistake is corrected with a new entry, never by editing an old one.
const refuse = function () {
  throw new Error("Ledger transactions cannot be changed or deleted");
};
ledgerTransactionSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "findOneAndReplace", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"],
  refuse
);
ledgerTransactionSchema.pre("save", function () {
  if (!this.isNew) refuse();
});

module.exports = mongoose.model("LedgerTransaction", ledgerTransactionSchema);
