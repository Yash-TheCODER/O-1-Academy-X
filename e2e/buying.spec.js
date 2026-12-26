import { buy, expect, logIn, logOut, test } from "./fixtures";

test("a link to a course works without an account", async ({ page }) => {
  await page.goto("/courses/payments");
  await expect(page.getByRole("heading", { name: "Payments Under the Hood" })).toBeVisible();
});

test("log in is only asked for when buying, and leads back to the course", async ({ page }) => {
  await page.goto("/courses/payments");
  await page.getByRole("button", { name: "Buy now" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Student", exact: true }).click();
  await page.waitForURL("**/courses/payments");
});

test("a payment that failed can be tried again", async ({ page }) => {
  await logIn(page, "Student");
  await page.goto("/courses/payments");
  await page.getByRole("button", { name: "Buy now" }).click();
  await page.getByRole("button", { name: "Let the payment fail" }).click();
  await expect(page.getByText("The payment failed")).toBeVisible();

  await page.getByRole("button", { name: "Buy now" }).click();
  await page.getByRole("button", { name: "Pay ₹899" }).click();
  await page.waitForURL("**/dashboard/enrolled-courses");
  await expect(page.getByText("Payments Under the Hood")).toBeVisible();
});

test("a refund takes the course away again", async ({ page }) => {
  await logIn(page, "Student");
  await buy(page, "payments");
  await page.goto("/dashboard/purchase-history");
  await page.getByRole("button", { name: /refund/i }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /refund/i }).click();
  await expect(page.getByText(/^Refund recorded/)).toBeVisible();
  await page.goto("/dashboard/enrolled-courses");
  await expect(page.getByText("Two Pointers and Sliding Window")).toBeVisible(); // a sample course they had before
  await expect(page.getByText("Payments Under the Hood")).toHaveCount(0);
});

test("a reported problem reaches the finance team, and the books still balance", async ({ page }) => {
  await logIn(page, "Student");
  await buy(page, "payments");
  await page.goto("/dashboard/purchase-history");
  await page.getByRole("button", { name: "Report a problem" }).first().click();
  await page.getByText("I was charged twice").click();
  await page.getByRole("button", { name: "Report the problem" }).click();
  await expect(page.getByText("We are looking into it", { exact: true })).toBeVisible();

  await logOut(page);
  await logIn(page, "Finance team");
  await expect(page.getByText("I was charged twice")).toBeVisible();
  await expect(page.getByText("The books balance")).toBeVisible();
});
