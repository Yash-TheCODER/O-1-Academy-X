const Payout = require("../models/Payout");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { whyNoPayout } = require("../shared/money.mjs");
const { instructorBalance, recordPayout } = require("./ledgerService");

exports.requestPayout = async (instructorId) => {
  const { firstName, lastName } = await User.findById(instructorId, "firstName lastName");
  let payout;
  try {
    payout = await Payout.create({ instructor: instructorId, instructorName: `${firstName} ${lastName}`, history: [{ status: "requested", by: String(instructorId) }] });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, "You already have a payout on its way");
    throw error;
  }

  // The open request now blocks any other one, so this balance cannot be spent twice.
  const { available } = await instructorBalance(instructorId);
  const refusal = whyNoPayout(available);
  if (refusal) {
    await payout.deleteOne();
    throw new ApiError(400, refusal);
  }
  payout.amount = available;
  await payout.save();
  await recordPayout("requested", payout);
  return payout;
};

exports.settlePayout = async ({ payoutId, decision, bankReference, note, adminId }) => {
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: "requested", amount: { $gt: 0 } },
    { status: decision, bankReference, $push: { history: { status: decision, by: adminId, note } } },
    { returnDocument: "after" }
  );
  if (!payout) throw new ApiError(409, "This payout was already settled");
  await recordPayout(decision, payout, adminId);
  return payout;
};
