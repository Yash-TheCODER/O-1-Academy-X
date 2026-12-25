import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, expect, test } from "vitest";
import { routes } from "./router";
import { leaveGuestMode } from "./services/session";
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
  await user.click(screen.getByRole("button", { name: "Pay the instructor" }));
  const ledger = screen.getByRole("region", { name: "Ledger entries" });
  expect(within(ledger).getByText("Payout")).toBeInTheDocument();
  expect(screen.getAllByText("₹900")).toHaveLength(2); // total debits and total credits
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
