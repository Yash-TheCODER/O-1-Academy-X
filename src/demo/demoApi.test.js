import { beforeEach, describe, expect, test } from "vitest";
import { guestToken } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import content from "./content.json";
import { resetDemo } from "./database";
import { handleDemoRequest } from "./demoApi";
import { GUEST_TASKS } from "./guestTasks";

const as = (role) => (method, path, options = {}) => handleDemoRequest(method, path, { ...options, token: guestToken(role) });
const student = as(ACCOUNT_TYPE.STUDENT);
const instructor = as(ACCOUNT_TYPE.INSTRUCTOR);
const admin = as(ACCOUNT_TYPE.ADMIN);

const buy = async (...courses) => {
  const { message: order } = await student("POST", "/payment/capturePayment", { body: { courses } });
  await student("POST", "/payment/verifyPayment", { body: { razorpay_order_id: order.id } });
  return order;
};
const books = async () => (await admin("GET", "/finance/overview")).data;

beforeEach(resetDemo);

describe("catalog", () => {
  const names = async (params) => (await student("GET", "/course/getAllCourses", { params })).data.map((course) => course.courseName);

  test("searches, filters and sorts like the real API", async () => {
    expect(await names({ search: "idempotency" })).toContain("Payments Under the Hood");
    expect((await names({ sort: "price-high" }))[0]).toBe("Competitive Programming Starter");
    expect(await names({ limit: 4, page: 3 })).toHaveLength(2);
  });

  test("only the first lecture can be watched before enrolling", async () => {
    const { data } = await student("POST", "/course/getCourseDetails", { body: { courseId: "hash-maps" } });
    const lectures = data.courseDetails.courseContent.flatMap((section) => section.subSection);
    expect(lectures.map((lecture) => Boolean(lecture.videoUrl))).toEqual([true, false, false]);
    expect(lectures.map((lecture) => Boolean(lecture.notes && lecture.quiz))).toEqual([true, false, false]);
    await expect(student("POST", "/course/getFullCourseDetails", { body: { courseId: "hash-maps" } })).rejects.toThrow(/Enroll/);
  });
});

describe("learning", () => {
  test("finishing the last lecture completes the course", async () => {
    await student("POST", "/course/updateCourseProgress", { body: { courseId: "two-pointers", subsectionId: "two-pointers-3" } });
    const { data } = await student("GET", "/profile/getEnrolledCourses");
    expect(data.find(({ _id }) => _id === "two-pointers")).toMatchObject({ progressPercentage: 100, completedAt: expect.any(String) });
  });
});

describe("money", () => {
  test("the sample books balance, and stay balanced through a sale and a refund", async () => {
    const before = await books();
    expect(before.balanced).toBe(true);

    await buy("payments", "hash-maps");
    const { data: orders } = await student("GET", "/payment/history");
    expect(orders[0].amount).toBe(139800);
    const during = await books();
    expect(during.balanced).toBe(true);
    expect(during.debits - before.debits).toBe(139800 + 2796 + 503); // the sale, and the gateway's 2% plus GST

    await student("POST", "/payment/refund", { body: { orderId: orders[0]._id, courseId: "payments" } });
    expect((await books()).balanced).toBe(true);
    const { data: enrolled } = await student("GET", "/profile/getEnrolledCourses");
    expect(enrolled.map(({ _id }) => _id)).toContain("hash-maps");
    expect(enrolled.map(({ _id }) => _id)).not.toContain("payments");
    await expect(student("POST", "/payment/refund", { body: { orderId: orders[0]._id, courseId: "payments" } })).rejects.toThrow(/already/);
  });

  test("a payout empties the available balance and cannot be asked for twice", async () => {
    const { data: before } = await instructor("GET", "/finance/earnings");
    expect(before.available).toBeGreaterThan(0);
    const { data: payout } = await instructor("POST", "/finance/payouts");
    expect(payout.amount).toBe(before.available);
    await expect(instructor("POST", "/finance/payouts")).rejects.toThrow(/already/);

    await admin("POST", "/finance/payouts/settle", { body: { payoutId: payout._id, decision: "paid", bankReference: "UTR1" } });
    const { data: after } = await instructor("GET", "/finance/earnings");
    expect(after).toMatchObject({ available: 0, onHold: before.onHold });
    expect((await books()).balanced).toBe(true);
  });

  test("reconciliation finds the missing payment once", async () => {
    expect((await admin("POST", "/finance/reconcile")).data.orders.recovered).toBe(1);
    expect((await admin("POST", "/finance/reconcile")).data.orders.recovered).toBe(0);
  });
});

describe("disputes", () => {
  const settle = (disputeId, decision) => admin("POST", "/finance/disputes/settle", { body: { disputeId, decision, reply: "Our answer" } });
  const onHold = async () => (await books()).accounts.find(({ account }) => account === "disputes_on_hold")?.balance ?? 0;

  test("money goes on hold, and a refund takes the course away", async () => {
    await buy("payments");
    const [order] = (await student("GET", "/payment/history")).data;
    const before = await onHold();
    const report = () => student("POST", "/payment/dispute", { body: { orderId: order._id, courseId: "payments", reason: "not_delivered" } });
    await report();
    await expect(report()).rejects.toThrow(/already/);
    await expect(student("POST", "/payment/refund", { body: { orderId: order._id, courseId: "payments" } })).rejects.toThrow(/looking into/);
    expect((await onHold()) - before).toBe(89900);

    const mine = (await admin("GET", "/finance/disputes")).data.find(({ course }) => course === "payments");
    const { data: advice } = await admin("POST", "/finance/disputes/draft", { body: { disputeId: mine._id } });
    expect(advice.decision).toBe("refund");
    await settle(mine._id, "refund");
    await expect(settle(mine._id, "reject")).rejects.toThrow(/already/);
    expect(await onHold()).toBe(before);
    expect((await books()).balanced).toBe(true);
    const item = (await student("GET", "/payment/history")).data[0].items[0];
    expect(item).toMatchObject({ refundedAt: expect.any(String), dispute: { reply: "Our answer" } });
  });

  test("rejecting returns the money to the instructor", async () => {
    const [sample] = (await admin("GET", "/finance/disputes")).data;
    await settle(sample._id, "reject");
    expect(await onHold()).toBe(0);
    expect((await books()).balanced).toBe(true);
  });
});

test("the lesson helper answers from the lesson, and only for enrolled students", async () => {
  const ask = (courseId, lectureId, question) => student("POST", "/course/askLesson", { body: { courseId, lectureId, question } });
  expect((await ask("two-pointers", "two-pointers-2", "What happens when the window moves?")).data.answer).toMatch(/add the item that enters/);
  expect((await ask("two-pointers", "two-pointers-2", "Who won the match?")).data.answer).toMatch(/does not answer that/);
  await expect(ask("payments", "payments-1", "Why?")).rejects.toThrow(/Enroll/);
});

test("every lesson has notes and a question with a valid answer", async () => {
  for (const { sections, level, price } of content.courses) {
    expect(price).toBeGreaterThan(0);
    expect(["Beginner", "Intermediate", "Advanced"]).toContain(level);
    for (const { notes, quiz } of sections.flatMap(({ lectures }) => lectures)) {
      expect(notes.length).toBeGreaterThan(1);
      expect(quiz.options[quiz.answer]).toBeTruthy();
    }
  }
});

test("changing a response does not change the sandbox", async () => {
  const { data } = await student("GET", "/course/getAllCourses");
  data[0].courseName = "Changed";
  expect((await student("GET", "/course/getAllCourses")).data[0].courseName).not.toBe("Changed");
});

test("every checklist link points at sample content that exists", async () => {
  for (const { to } of Object.values(GUEST_TASKS).flat()) {
    const courseId = to?.match(/^\/(?:courses|view-course|certificate)\/(.+)$/)?.[1];
    if (courseId) await student("POST", "/course/getCourseDetails", { body: { courseId } });
  }
});
