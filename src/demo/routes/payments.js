import { toPaise, whyNoDispute, whyNoRefund } from "../../../backend/shared/money.mjs";
import { RequestError } from "../../services/RequestError";
import { ACCOUNT_TYPE } from "../../utils/constants";
import { findCourse, personOf } from "../courseViews";
import { db, lecturesOf, newId } from "../database";
import { recordCharge, recordDispute, recordPurchase, recordRefund } from "../demoLedger";

function completeOrder(courses) {
  const items = courses.map(({ _id, thumbnail, courseName, instructor, price }) => ({
    course: { _id, thumbnail }, courseName, instructor, price: toPaise(price),
  }));
  const amount = items.reduce((sum, item) => sum + item.price, 0);
  const order = {
    _id: newId(), amount, items, status: "paid", razorpayPaymentId: amount ? "simulated" : undefined, paidAt: new Date().toISOString(),
  };
  for (const item of items) {
    db.enrollments[item.course._id] ??= { completed: [], completedAt: null };
    if (item.price > 0) recordPurchase(db.ledger, order, item, order.paidAt);
  }
  if (amount) recordCharge(db.ledger, order, amount, items.map(({ courseName }) => courseName).join(", "), order.paidAt);
  db.orders.unshift(order);
}

// Buying a course, and getting the money back.
export const paymentRoutes = {
  "POST /payment/capturePayment": ({ body, user }) => {
    if (user.accountType !== ACCOUNT_TYPE.STUDENT) throw new RequestError("This action is only available to Student accounts", 403);
    const courses = body.courses.map(findCourse);
    const owned = courses.find((course) => db.enrollments[course._id]);
    if (owned) throw new RequestError(`You are already enrolled in ${owned.courseName}`, 409);
    const amount = courses.reduce((sum, course) => sum + toPaise(course.price), 0);
    if (amount === 0) {
      completeOrder(courses);
      return { enrolled: true, message: "You're enrolled" };
    }
    const id = newId();
    db.pendingOrders[id] = courses.map((course) => course._id);
    return { enrolled: false, message: { id, amount, currency: "INR" } };
  },
  "POST /payment/verifyPayment": ({ body }) => {
    const pending = db.pendingOrders[body.razorpay_order_id];
    if (!pending) throw new RequestError("We could not find that order", 404);
    completeOrder(pending.map(findCourse));
    delete db.pendingOrders[body.razorpay_order_id];
    return {};
  },
  "GET /payment/history": () => ({
    data: db.orders.map((order) => ({
      ...order,
      items: order.items.map((item) => ({ ...item, dispute: db.disputes.find((dispute) => dispute.order._id === order._id && dispute.course === item.course._id) })),
    })),
  }),
  "POST /payment/dispute": ({ body, user }) => {
    const order = db.orders.find(({ _id }) => _id === body.orderId);
    const item = order?.items.find(({ course }) => course._id === body.courseId);
    if (!item) throw new RequestError("We could not find that purchase", 404);
    if (item.refundedAt) throw new RequestError("This course was already refunded", 409);
    if (item.price === 0) throw new RequestError("Free courses have nothing to refund", 400);
    if (db.disputes.some((dispute) => dispute.order._id === order._id && dispute.course === body.courseId)) throw new RequestError("You have already reported this purchase", 409);
    const refusal = whyNoDispute(order);
    if (refusal) throw new RequestError(refusal, 400);
    const dispute = {
      _id: newId(), order: { _id: order._id, paidAt: order.paidAt }, course: body.courseId, courseName: item.courseName, instructor: item.instructor,
      user: personOf(user._id), amount: item.price, reason: body.reason, message: body.message, status: "open", createdAt: new Date().toISOString(),
    };
    db.disputes.unshift(dispute);
    recordDispute(db.ledger, dispute, "opened");
    return { message: "We are looking into it. The money is on hold until we decide" };
  },
  "POST /payment/refund": ({ body }) => {
    const order = db.orders.find(({ _id }) => _id === body.orderId);
    const item = order?.items.find(({ course }) => course._id === body.courseId);
    if (!item) throw new RequestError("We could not find that purchase", 404);
    if (item.refundedAt) throw new RequestError("This course was already refunded", 409);
    if (item.price === 0) throw new RequestError("Free courses have nothing to refund", 400);
    if (db.disputes.some((dispute) => dispute.order._id === order._id && dispute.course === body.courseId && dispute.status === "open")) {
      throw new RequestError("We are already looking into this purchase", 409);
    }
    const refusal = whyNoRefund({
      paidAt: order.paidAt, lessonsDone: db.enrollments[body.courseId].completed.length, lessonsTotal: lecturesOf(findCourse(body.courseId)).length,
    });
    if (refusal) throw new RequestError(refusal, 400);
    recordRefund(db.ledger, order, item);
    item.refundedAt = new Date().toISOString();
    delete db.enrollments[body.courseId];
    return { message: "Refund recorded. In guest mode no real money moves" };
  },
};
