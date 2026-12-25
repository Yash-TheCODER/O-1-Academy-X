const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Order = require("../models/Order");
const User = require("../models/User");
const { sendInBackground } = require("../utils/mailSender");
const { enrollmentEmail, paymentReceiptEmail } = require("../mail/templates");

// Every write here can be repeated without changing the result. The browser and the
// Razorpay webhook may both report the same payment, and a failed run can simply be retried.
const enroll = async (userId, courseIds) => {
  for (const courseId of courseIds) {
    const progress = await CourseProgress.findOneAndUpdate(
      { courseID: courseId, userId },
      { $setOnInsert: { completedVideos: [] } },
      { upsert: true, new: true }
    );
    await Course.updateOne({ _id: courseId }, { $addToSet: { studentsEnrolled: userId } });
    await User.updateOne({ _id: userId }, { $addToSet: { courses: courseId, courseProgress: progress._id } });
  }
};

exports.completeOrder = async (order, paymentId) => {
  await enroll(order.user, order.items.map((item) => item.course));

  // Only the call that flips the status sends the emails.
  const justPaid = await Order.findOneAndUpdate(
    { _id: order._id, status: "created" },
    { status: "paid", razorpayPaymentId: paymentId, paidAt: new Date() },
    { new: true }
  );
  if (!justPaid) return;

  const student = await User.findById(order.user, "firstName email");
  if (!student) return;
  sendInBackground(student.email, "You're enrolled", enrollmentEmail(student.firstName, order.items.map((item) => item.courseName)));
  if (order.amount > 0) {
    sendInBackground(
      student.email,
      "Payment received",
      paymentReceiptEmail(student.firstName, { amount: order.amount, orderId: order.razorpayOrderId, paymentId })
    );
  }
};
