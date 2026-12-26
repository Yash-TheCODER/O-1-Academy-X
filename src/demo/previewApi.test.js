import { beforeEach, expect, test } from "vitest";
import { PREVIEW_ACCOUNTS, PREVIEW_CODE, PREVIEW_PASSWORD } from "../services/preview";
import { resetDemo } from "./database";
import { handlePreviewRequest } from "./previewApi";

const call = (method, path, body, token) => handlePreviewRequest(method, path, { body, token });
const login = (email, password = PREVIEW_PASSWORD) => call("POST", "/auth/login", { email, password });
const signUp = async (email) => {
  await call("POST", "/auth/sendotp", { email });
  await call("POST", "/auth/signup", { firstName: "Asha", lastName: "Rao", email, password: "long-enough", accountType: "Student", otp: PREVIEW_CODE });
  return login(email, "long-enough");
};
const courses = async (token) => (await call("GET", "/profile/getEnrolledCourses", undefined, token)).data.map(({ _id }) => _id);

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

test("every test account can log in, and a wrong password cannot", async () => {
  for (const { email } of PREVIEW_ACCOUNTS) expect((await login(email)).user.email).toBe(email);
  await expect(login(PREVIEW_ACCOUNTS[0].email, "wrong")).rejects.toThrow(/incorrect/);
});

test("a new student starts empty, buys a course, and keeps it apart from the other student", async () => {
  await expect(signUp(PREVIEW_ACCOUNTS[0].email)).rejects.toThrow(/already has an account/);
  const { token, user } = await signUp("asha@example.com");
  expect(user.firstName).toBe("Asha");
  expect(await courses(token)).toEqual([]);
  const { message: order } = await call("POST", "/payment/capturePayment", { courses: ["python"] }, token);
  await call("POST", "/payment/verifyPayment", { razorpay_order_id: order.id }, token);
  expect(await courses(token)).toEqual(["python"]);

  const other = await login(PREVIEW_ACCOUNTS[0].email);
  expect(await courses(other.token)).not.toContain("python");
  await login("asha@example.com", "long-enough");
  expect(await courses(token)).toEqual(["python"]);
});

test("visitors can browse, and see that they own nothing", async () => {
  expect((await call("GET", "/course/getAllCourses")).data.length).toBeGreaterThan(5);
  expect((await call("POST", "/course/getCourseDetails", { courseId: "express-apis" })).data.isEnrolled).toBe(false);
});

test("passwords can be changed and reset", async () => {
  const { token, user } = await signUp("asha@example.com");
  await expect(call("POST", "/auth/changepassword", { oldPassword: "wrong", newPassword: "second-one" }, token)).rejects.toThrow(/current password/);
  await call("POST", "/auth/changepassword", { oldPassword: "long-enough", newPassword: "second-one" }, token);
  await login(user.email, "second-one");
  await call("POST", "/auth/reset-password", { token: encodeURIComponent(user.email), password: "third-one" });
  await login(user.email, "third-one");
});
