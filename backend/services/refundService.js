const CourseProgress = require("../models/CourseProgress");
const Course = require("../models/Course");
const Order = require("../models/Order");
const Refund = require("../models/Refund");
const Section = require("../models/Section");
const ApiError = require("../utils/ApiError");
const { getRazorpay } = require("../config/razorpay");
const { REFUND_WINDOW_DAYS, recordRefund, refundCutoff } = require("./ledgerService");
const { unenroll } = require("./enrollmentService");

const LOCK_MS = 2 * 60 * 1000;

const progressShare = async (userId, courseId) => {
  const [progress, course] = await Promise.all([
    CourseProgress.findOne({ userId, courseID: courseId }).lean(),
    Course.findById(courseId, "courseContent").lean(),
  ]);
  const sections = await Section.find({ _id: { $in: course?.courseContent ?? [] } }, "subSection").lean();
  const total = sections.reduce((sum, section) => sum + section.subSection.length, 0);
  return total ? (progress?.completedVideos.length ?? 0) / total : 0;
};

// Only one request at a time may talk to Razorpay about a refund. A lock older than
// two minutes belongs to a request that died, so the next one may take over.
const claim = async (order, item) => {
  const key = { order: order._id, course: item.course };
  try {
    return await Refund.create({ ...key, user: order.user, amount: item.price });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  const refund = await Refund.findOneAndUpdate(
    { ...key, $or: [{ status: "failed" }, { status: "pending", lockedAt: { $lt: new Date(Date.now() - LOCK_MS) } }] },
    { status: "pending", lockedAt: new Date(), $unset: { failure: 1 } },
    { returnDocument: "after" }
  );
  if (!refund) throw new ApiError(409, "This refund is already being processed");
  return refund;
};

const sendToGateway = async (order, refund) => {
  const { payments } = getRazorpay();
  // An earlier attempt may have reached Razorpay even though we never saw the answer.
  const existing = await payments.fetchMultipleRefund(order.razorpayPaymentId);
  const match = existing.items?.find((item) => item.notes?.refund === String(refund._id));
  return match ?? payments.refund(order.razorpayPaymentId, { amount: refund.amount, notes: { refund: String(refund._id) } });
};

exports.refundCourse = async ({ orderId, courseId, userId }) => {
  const order = await Order.findOne({ _id: orderId, user: userId, status: "paid" });
  const item = order?.items.find(({ course }) => course.equals(courseId));
  if (!item) throw new ApiError(404, "We could not find that purchase");
  if (item.refundedAt) throw new ApiError(409, "This course was already refunded");
  if (item.price === 0) throw new ApiError(400, "Free courses have nothing to refund");
  if (order.paidAt < refundCutoff()) throw new ApiError(400, `Refunds are available for ${REFUND_WINDOW_DAYS} days after purchase`);
  if ((await progressShare(userId, courseId)) >= 0.5) throw new ApiError(400, "Refunds are available until half of the course is done");

  const refund = await claim(order, item);
  let gatewayRefund;
  try {
    gatewayRefund = await sendToGateway(order, refund);
  } catch (error) {
    await Refund.updateOne({ _id: refund._id }, { status: "failed", failure: error.error?.description || error.message });
    console.error("Refund failed", refund.id, error);
    throw new ApiError(502, "The payment provider did not accept the refund. Please try again");
  }

  // The money is on its way back. Everything from here on can be repeated safely.
  await recordRefund(order, item);
  await unenroll(userId, courseId);
  await Order.updateOne({ _id: order._id, "items.course": courseId }, { $set: { "items.$.refundedAt": new Date() } });
  await Refund.updateOne({ _id: refund._id }, { status: "processed", razorpayRefundId: gatewayRefund.id });
};
