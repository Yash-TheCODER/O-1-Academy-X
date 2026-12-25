const Dispute = require("../models/Dispute");
const Order = require("../models/Order");
const ApiError = require("../utils/ApiError");
const { recordDisputeOpened, recordDisputeRefunded, recordDisputeRejected } = require("./ledgerService");
const { findPurchase, lessonProgress, returnMoney } = require("./refundService");

const DAY = 24 * 60 * 60 * 1000;
const DISPUTE_DAYS = 120; // as long as most banks allow

exports.openDispute = async ({ orderId, courseId, userId, reason, message }) => {
  const { order, item } = await findPurchase(orderId, courseId, userId);
  if (Date.now() - order.paidAt > DISPUTE_DAYS * DAY) throw new ApiError(400, `Problems can be reported for ${DISPUTE_DAYS} days after purchase`);
  let dispute;
  try {
    dispute = await Dispute.create({ order: orderId, course: courseId, courseName: item.courseName, instructor: item.instructor, user: userId, amount: item.price, reason, message });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, "You have already reported this purchase");
    throw error;
  }
  await recordDisputeOpened(dispute, order);
  return dispute;
};

// What our own records say about a dispute. This is all the assistant gets to see.
const factsFor = async (dispute) => {
  const [{ done, total }, otherPayments] = await Promise.all([
    lessonProgress(dispute.user._id, dispute.course),
    Order.countDocuments({ _id: { $ne: dispute.order._id }, user: dispute.user._id, status: "paid", "items.course": dispute.course }),
  ]);
  return {
    lessonsDone: done,
    lessonsTotal: total,
    otherPayments,
    daysAfterPurchase: Math.max(0, Math.round((dispute.createdAt - dispute.order.paidAt) / DAY)),
  };
};
const withPeople = (query) => query.populate("user", "firstName lastName").populate("order", "paidAt razorpayPaymentId");

exports.listDisputes = async () => {
  const disputes = await withPeople(Dispute.find().sort({ createdAt: -1 }).limit(50)).lean();
  const known = disputes.filter(({ user }) => user); // someone who deleted their account has no facts left
  const list = await Promise.all(known.map(async (dispute) => ({ ...dispute, facts: await factsFor(dispute) })));
  return list.sort((a, b) => (b.status === "open") - (a.status === "open"));
};

exports.disputeFacts = async (disputeId) => {
  const dispute = await withPeople(Dispute.findById(disputeId)).lean();
  if (!dispute?.user) throw new ApiError(404, "We could not find that dispute");
  return { ...dispute, ...(await factsFor(dispute)), studentName: dispute.user.firstName };
};

exports.settleDispute = async ({ disputeId, decision, reply, adminId }) => {
  const decided = { reply, decidedBy: adminId, decidedAt: new Date() };
  if (decision === "reject") {
    const dispute = await Dispute.findOneAndUpdate({ _id: disputeId, status: "open" }, { ...decided, status: "rejected" }, { returnDocument: "after" });
    if (!dispute) throw new ApiError(409, "This dispute was already decided");
    await recordDisputeRejected(dispute, await Order.findById(dispute.order, "paidAt"));
    return dispute;
  }

  // "refunding" can be taken up again, so a crash half-way does not leave the student waiting.
  // Two at once cannot both pay: the refund itself is claimed by one of them.
  const dispute = await Dispute.findOneAndUpdate({ _id: disputeId, status: { $in: ["open", "refunding"] } }, { ...decided, status: "refunding" }, { returnDocument: "after" });
  if (!dispute) throw new ApiError(409, "This dispute was already decided");
  const order = await Order.findById(dispute.order);
  const item = order.items.find(({ course }) => course.equals(dispute.course));
  // Already refunded means that an earlier try got this far and stopped.
  if (item.refundedAt) await recordDisputeRefunded(dispute, order);
  else await returnMoney(order, item, () => recordDisputeRefunded(dispute, order));
  return Dispute.findByIdAndUpdate(disputeId, { status: "refunded" }, { returnDocument: "after" });
};
