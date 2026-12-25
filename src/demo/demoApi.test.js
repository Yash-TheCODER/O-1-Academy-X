import { beforeEach, describe, expect, test } from "vitest";
import { guestToken } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { handleDemoRequest, resetDemo } from "./demoApi";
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
    expect(await names({ search: "ledger" })).toEqual(["Double-Entry Ledgers for Developers"]);
    expect(await names({ price: "free" })).toHaveLength(3);
    expect((await names({ sort: "price-high" }))[0]).toBe("System Design Basics");
    expect(await names({ limit: 4, page: 3 })).toHaveLength(2);
  });

  test("only the first lecture can be watched before enrolling", async () => {
    const { data } = await student("POST", "/course/getCourseDetails", { body: { courseId: "hash-maps" } });
    const lectures = data.courseDetails.courseContent.flatMap((section) => section.subSection);
    expect(lectures.map((lecture) => Boolean(lecture.videoUrl))).toEqual([true, false, false]);
    await expect(student("POST", "/course/getFullCourseDetails", { body: { courseId: "hash-maps" } })).rejects.toThrow(/Enroll/);
  });
});

describe("learning", () => {
  test("finishing the last lecture completes the course", async () => {
    await student("POST", "/course/updateCourseProgress", { body: { courseId: "big-o", subsectionId: "big-o-4" } });
    const { data } = await student("GET", "/profile/getEnrolledCourses");
    expect(data.find(({ _id }) => _id === "big-o")).toMatchObject({ progressPercentage: 100, completedAt: expect.any(String) });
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
    expect(during.debits - before.debits).toBe(139800);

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
