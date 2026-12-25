import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";
import { call, resetSandbox } from "./console/client";
import { crashAt, STEPS } from "./content/crashes";
import { SCENARIOS } from "./components/home/scenarios";
import { routes } from "./router";
import { setToken } from "./slices/authSlice";
import { store } from "./store";

const open = (path) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<Provider store={store}><RouterProvider router={router} /></Provider>);
  return router;
};
const main = async () => within(await screen.findByRole("main"));

beforeEach(async () => {
  store.dispatch(setToken(null));
  await resetSandbox();
});

test("home and the console open without an account, and show a balanced ledger", async () => {
  const router = open("/");
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Break it. The money still adds up.");
  await router.navigate("/console/ledger");
  expect(await screen.findByText("Both sides are equal")).toBeInTheDocument();
});

test("old links still lead somewhere useful", async () => {
  const router = open("/guest");
  await waitFor(() => expect(router.state.location.pathname).toBe("/console"));
  await router.navigate("/about");
  await waitFor(() => expect(router.state.location.pathname).toBe("/architecture"));
});

test("a dispute can be drafted by the assistant, sent, and decided", async () => {
  const user = userEvent.setup();
  open("/console/disputes");
  const page = await main();
  await user.click(await page.findByRole("button", { name: "Draft my answer" }));
  await waitFor(() => expect(page.getByRole("textbox", { name: "Your answer to the bank" }).value.length).toBeGreaterThan(40));
  await user.click(page.getByRole("button", { name: "Send to the bank" }));
  await user.click(await page.findByRole("button", { name: "Ask for the decision" }));
  await waitFor(() => expect(page.getAllByText("Won").length).toBeGreaterThan(1));
  expect((await call("ledger")).balanced).toBe(true);
});

test("a refund cannot be larger than the payment", async () => {
  const { payment } = await call("createPayment", { amount: 50000, instrument: { test: "ok" }, customer: { name: "Asha", email: "asha@example.com" }, description: "Test" });
  const user = userEvent.setup();
  open(`/console/payments/${payment.id}`);
  await user.click(await (await main()).findByRole("button", { name: "Refund" }));
  const dialog = within(await screen.findByRole("dialog"));
  const amount = dialog.getByRole("spinbutton");
  await user.clear(amount);
  await user.type(amount, "600");
  expect(dialog.getByRole("button", { name: /^Refund/ })).toBeDisabled();
  await user.clear(amount);
  await user.type(amount, "200");
  await user.click(dialog.getByRole("button", { name: "Refund ₹200.00" }));
  expect(await screen.findByText("Partly refunded")).toBeInTheDocument();
});

test("a visitor can buy a course, and the payment shows up in the console", async () => {
  const user = userEvent.setup();
  const router = open("/courses/reliability");
  await user.click(await (await main()).findByRole("button", { name: "Add to cart" }));
  await router.navigate("/cart");
  await user.click(await (await main()).findByRole("button", { name: "Check out" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("radio", { name: /Card without enough money/ }));
  await user.click(dialog.getByRole("button", { name: "Pay ₹999" }));
  expect(await dialog.findByRole("alert")).toBeInTheDocument();
  await user.click(dialog.getByRole("radio", { name: /priya@nodal/ }));
  await user.click(dialog.getByRole("button", { name: "Pay ₹999" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/dashboard/enrolled-courses"));
  expect(await screen.findByRole("heading", { name: "Never Charge Twice" })).toBeInTheDocument();
  expect(store.getState().cart.cart).toEqual([]);
  const { payments } = await call("listPayments", { search: "visitor@example.com" });
  expect(payments.map(({ status }) => status)).toEqual(["captured", "failed"]);
});

test("a webhook shows the signed request", async () => {
  const user = userEvent.setup();
  open("/console/webhooks");
  await user.click((await (await main()).findAllByRole("button", { name: "See request" }))[0]);
  const dialog = within(await screen.findByRole("dialog"));
  expect(await dialog.findByText(/Nodal-Signature: t=\d+,v1=[0-9a-f]{64}/)).toBeInTheDocument();
});

test("teaching and admin pages need a real account", async () => {
  const router = open("/dashboard/finance");
  await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  await router.navigate("/dashboard/settings");
  await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
});

// The live server still runs the first version of the API, which sends fewer fields. The
// pages used to crash on that.
test("a course page survives an old server that leaves fields out", async () => {
  store.dispatch(setToken("a-token"));
  const course = {
    _id: "old", courseName: "C bootcamp class", courseDescription: "All basics of C", price: 499, thumbnail: "x.png", tag: ["c"], instructions: ["None"], whatYouWillLearn: "Basics",
    instructor: { _id: "i", firstName: "Asha", lastName: "Rao", additionalDetails: { about: null } }, ratingAndReviews: [{ _id: "r", rating: 4, review: "Good" }], studentsEnrolled: ["a", "b"], createdAt: "2024-07-01T00:00:00Z",
    courseContent: [{ _id: "s", sectionName: "Start", subSection: [{ _id: "l", title: "Hello", timeDuration: "12.5", description: "First" }] }],
  };
  const answers = { getFullCourseDetails: { courseDetails: course, totalDuration: "12s" }, getCourseDetails: { courseDetails: course, totalDuration: "12s" } };
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const name = Object.keys(answers).find((key) => String(url).includes(key));
    return name
      ? new Response(JSON.stringify({ success: true, data: answers[name] }), { status: 200, headers: { "Content-Type": "application/json" } })
      : new Response(JSON.stringify({ success: false, message: "Not there" }), { status: 404, headers: { "Content-Type": "application/json" } });
  }));
  open("/courses/old");
  expect(await screen.findByRole("heading", { name: "C bootcamp class" })).toBeInTheDocument();
  expect(screen.queryByText("This page did not load")).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});

test.each(SCENARIOS.map((scenario) => [scenario.tab, scenario]))("home scenario runs: %s", async (_name, scenario) => {
  const steps = await scenario.run();
  expect(steps.length).toBeGreaterThan(3);
  expect(steps.at(-1)[0]).toMatch({ double: /Second tap/, lost: /Found by reconciliation/, outage: /breaker is open/, stolen: /Failed/, dispute: /Dispute won/, webhook: /15 seconds later: the shop answers/ }[scenario.id]);
});

test.each(STEPS.map(({ id }) => [id]))("stopping the server at '%s' never doubles or loses money", async (id) => {
  const result = await crashAt(id);
  expect(result).toMatchObject({ payments: 1, balanced: true, charges: id === "sent" ? 0 : 1, status: id === "sent" ? "failed" : "captured" });
});
