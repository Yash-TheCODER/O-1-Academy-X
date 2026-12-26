import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setToken } from "../slices/authSlice";
import { store } from "../store";
import { confirmAfterPayment, createOrder } from "./checkout";

const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const server = (answers) => vi.stubGlobal("fetch", vi.fn(async (url) => answers[Object.keys(answers).find((path) => String(url).includes(path))]()));

beforeEach(() => store.dispatch(setToken("a-token")));
afterEach(() => vi.unstubAllGlobals());

test("a failure that comes with status 200 is still a failure", async () => {
  server({ capturePayment: () => answer(200, { success: false, message: "Student is already Enrolled" }) });
  await expect(createOrder(["a"], "key")).rejects.toThrow("Student is already Enrolled");
});

test("after paying, a lost answer is not an error when the course has arrived", async () => {
  server({ verifyPayment: () => answer(500, { message: "Oops" }), getEnrolledCourses: () => answer(200, { data: [{ _id: "a" }] }) });
  await expect(confirmAfterPayment({}, ["a"])).resolves.toBeUndefined();
});

test("after paying, a missing course says so, and warns against paying again", async () => {
  server({ verifyPayment: () => answer(500, { message: "Oops" }), getEnrolledCourses: () => answer(200, { data: [] }) });
  await expect(confirmAfterPayment({}, ["a"])).rejects.toThrow(/do not pay again/);
});
