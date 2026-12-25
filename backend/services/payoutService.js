const Payout = require("../models/Payout");
const ApiError = require("../utils/ApiError");
const { instructorBalance, recordPayoutPaid, recordPayoutRejected, recordPayoutRequest } = require("./ledgerService");

const MIN_PAYOUT = 100 * 100; // paise

exports.requestPayout = async (instructorId) => {
  let payout;
  try {
    payout = await Payout.create({ instructor: instructorId, history: [{ status: "requested", by: String(instructorId) }] });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, "You already have a payout on its way");
    throw error;
  }

  // The open request now blocks any other one, so this balance cannot be spent twice.
  const { available } = await instructorBalance(instructorId);
  if (available < MIN_PAYOUT) {
    await payout.deleteOne();
    throw new ApiError(400, `You need at least ₹${MIN_PAYOUT / 100} available to withdraw`);
  }
  payout.amount = available;
  await payout.save();
  await recordPayoutRequest(payout);
  return payout;
};

exports.settlePayout = async ({ payoutId, decision, bankReference, note, adminId }) => {
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: "requested", amount: { $gt: 0 } },
    { status: decision, bankReference, $push: { history: { status: decision, by: adminId, note } } },
    { new: true }
  );
  if (!payout) throw new ApiError(409, "This payout was already settled");
  await (decision === "paid" ? recordPayoutPaid : recordPayoutRejected)(payout, adminId);
  return payout;
};
