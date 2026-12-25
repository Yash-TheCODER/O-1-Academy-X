import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";
import { routes } from "./router";
import { leaveGuestMode } from "./services/session";
import { setToken } from "./slices/authSlice";
import { store } from "./store";

const open = (path) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<Provider store={store}><RouterProvider router={router} /></Provider>);
  return router;
};
const main = async () => within(await screen.findByRole("main"));
const enterAs = async (user, role) => {
  const router = open("/guest");
  await user.click(await (await main()).findByRole("button", { name: new RegExp(`^${role}`) }));
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/dashboard/));
  return router;
};

// What the first version of the API answers, which is still live. It sends fewer fields, and the
// course page used to crash on that.
const oldCourse = {
  _id: "old", courseName: "C bootcamp class", courseDescription: "All basics of C", price: 499, thumbnail: "x.png", tag: ["c"], instructions: ["None"], whatYouWillLearn: "Basics",
  instructor: { _id: "i", firstName: "Asha", lastName: "Rao", additionalDetails: { about: null } }, ratingAndReviews: [{ _id: "r", rating: 4, review: "Good" }], studentsEnrolled: ["a"], createdAt: "2024-07-01T00:00:00Z",
  courseContent: [{ _id: "s", sectionName: "Start", subSection: [{ _id: "l", title: "Hello", timeDuration: "12.5", description: "First" }] }],
};
const serverWith = (path, data) => {
  const reply = (body, status) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  vi.stubGlobal("fetch", vi.fn(async (url) => (String(url).includes(path) ? reply({ success: true, data }, 200) : reply({ success: false, message: "Not there" }, 404))));
};

beforeEach(async () => {
  await store.dispatch(leaveGuestMode());
});

test("home explains the platform even when the server is unreachable", async () => {
  open("/");
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Learn it once. Recall it in O(1).");
  expect(screen.getByRole("heading", { name: /three seats/ })).toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent(/explore as a guest/i);
});

test("the home page ledger always balances", async () => {
  const user = userEvent.setup();
  open("/");
  await user.click(await screen.findByRole("button", { name: /Sell a/ }));
  await user.click(screen.getByRole("button", { name: "Dispute it" }));
  await user.click(screen.getByRole("button", { name: "The student is wrong" }));
  await user.click(screen.getByRole("button", { name: "Pay the instructor" }));
  const ledger = screen.getByRole("region", { name: "Ledger entries" });
  expect(within(ledger).getByText("Payout")).toBeInTheDocument();
  expect(screen.getAllByText("₹1,911.80")).toHaveLength(2); // total debits and total credits
});

test("private pages send visitors to log in, and offer guest mode there", async () => {
  const router = open("/dashboard/enrolled-courses");
  await screen.findByRole("heading", { name: "Welcome back" });
  expect(router.state.location.pathname).toBe("/login");
  expect(screen.getByRole("link", { name: "Continue as a guest" })).toBeInTheDocument();
});

test("a guest can buy a course from start to finish", async () => {
  const user = userEvent.setup();
  const router = await enterAs(user, "Student");
  await router.navigate("/courses/hash-maps");
  await user.click(await (await main()).findByRole("button", { name: "Add to cart" }));
  await router.navigate("/cart");
  await user.click(await (await main()).findByRole("button", { name: "Check out" }));
  await user.click(await screen.findByRole("button", { name: "Pay ₹499" }));
  expect(await (await main()).findByRole("heading", { name: "Hash Maps in Practice" })).toBeInTheDocument();
  expect(store.getState().cart.cart).toEqual([]);
  expect(store.getState().guest.done).toEqual(expect.arrayContaining(["open-course", "cart", "pay"]));
});

test("each role only reaches its own pages", async () => {
  const user = userEvent.setup();
  const router = await enterAs(user, "Finance");
  expect(await screen.findByRole("heading", { name: "The books balance" })).toBeInTheDocument();
  await router.navigate("/dashboard/earnings");
  await waitFor(() => expect(router.state.location.pathname).toBe("/dashboard/finance"));
});

test("a visitor who wants to buy logs in first, and never ends up in guest mode", async () => {
  const user = userEvent.setup();
  serverWith("getCourseDetails", { courseDetails: oldCourse, totalDuration: "12s" });
  const router = open("/courses/visitor-course");
  await user.click(await (await main()).findByRole("button", { name: "Buy now" }));
  await user.click(within(await screen.findByRole("dialog", { name: "Log in to buy this" })).getByRole("button", { name: "Log in" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  expect(router.state.location.state.from).toBe("/courses/visitor-course");
  expect(store.getState().auth.token).toBeNull();
  vi.unstubAllGlobals();
});

test("the finance team can draft a reply and decide a dispute", async () => {
  const user = userEvent.setup();
  await enterAs(user, "Finance");
  await user.click(await screen.findByRole("button", { name: "Decide" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "Draft a reply" }));
  expect(await dialog.findByText("Suggestion: refund the student.")).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Refund the student" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(await screen.findByText("Refunded")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "The books balance" })).toBeInTheDocument();
});

test("a course page asks again after someone logs in, because they may own the course", async () => {
  serverWith("getCourseDetails", { courseDetails: oldCourse, totalDuration: "12s", isEnrolled: false });
  open("/courses/owned");
  expect(await (await main()).findByRole("button", { name: "Buy now" })).toBeInTheDocument();
  serverWith("getCourseDetails", { courseDetails: oldCourse, totalDuration: "12s", isEnrolled: true });
  act(() => store.dispatch(setToken("a-token")));
  expect(await screen.findByRole("link", { name: "Continue learning" })).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test("a course page survives an old server that leaves fields out", async () => {
  store.dispatch(setToken("a-token"));
  serverWith("getCourseDetails", { courseDetails: oldCourse, totalDuration: "12s" });
  open("/courses/old");
  expect(await screen.findByRole("heading", { name: "C bootcamp class" })).toBeInTheDocument();
  expect(screen.getByText(/1 lesson\./)).toBeInTheDocument();
  vi.unstubAllGlobals();
});
