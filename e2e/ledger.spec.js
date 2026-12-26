import { expect, test } from "./fixtures";

test("the ledger on the home page balances through a sale, a dispute and a payout", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section").filter({ has: page.getByRole("region", { name: "Ledger entries" }) });
  const press = (name) => section.getByRole("button", { name }).click();
  await press("Sell a ₹500 course");
  await press("Dispute it");
  await expect(section.getByRole("button", { name: "Pay the instructor" })).toHaveCount(0);
  await press("The student is wrong");
  await press("Pay the instructor");
  await expect(section.getByText("Balanced")).toBeVisible();
  await expect(section.getByRole("button", { name: "Pay the instructor" })).toBeDisabled();
});
