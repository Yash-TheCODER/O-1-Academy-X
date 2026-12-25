const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Order = require("../models/Order");
const User = require("../models/User");
const { recordPurchase } = require("./ledgerService");
const { sendInBackground } = require("../utils/mailSender");
const { enrollmentEmail, paymentReceiptEmail } = require("../mail/templates");

const enroll = async (userId, courseId) => {
  const progress = await CourseProgress.findOneAndUpdate(
    { courseID: courseId, userId },
    { $setOnInsert: { completedVideos: [] } },
    { upsert: true, returnDocument: "after" }
  );
  await Course.updateOne({ _id: courseId }, { $addToSet: { studentsEnrolled: userId } });
  await User.updateOne({ _id: userId }, { $addToSet: { courses: courseId, courseProgress: progress._id } });
};

exports.unenroll = async (userId, courseId) => {
  const progress = await CourseProgress.findOneAndDelete({ courseID: courseId, userId });
  await Course.updateOne({ _id: courseId }, { $pull: { studentsEnrolled: userId } });
  await User.updateOne({ _id: userId }, { $pull: { courses: courseId, ...(progress && { courseProgress: progress._id }) } });
};

// Gives the student what they paid for and records the money. The browser, the webhook and
// the reconciliation job can all report the same payment, so every step here can safely run
// again: enrolling uses $addToSet and upsert, and the ledger refuses a repeated reference.
exports.completeOrder = async (order, paymentId) => {
  if (order.status === "paid") return;
  const paidAt = new Date();

  for (const item of order.items) {
    await enroll(order.user, item.course);
    if (item.price > 0) await recordPurchase(order, item, paidAt);
  }

  // Only the call that flips the status sends the emails.
  const justPaid = await Order.findOneAndUpdate(
    { _id: order._id, status: "created" },
    { status: "paid", razorpayPaymentId: paymentId, paidAt },
    { returnDocument: "after" }
  );
  if (!justPaid) return;

  const student = await User.findById(order.user, "firstName email");
  if (!student) return;
  sendInBackground(student.email, "You're enrolled", enrollmentEmail(student.firstName, order.items.map((item) => item.courseName)));
  if (order.amount > 0) {
    sendInBackground(
      student.email,
      "Payment received",
      paymentReceiptEmail(student.firstName, { amount: (order.amount / 100).toFixed(2), orderId: order.razorpayOrderId, paymentId })
    );
  }
};
