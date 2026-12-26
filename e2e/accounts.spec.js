import { expect, logIn, test } from "./fixtures";

test("signing up with the code from the email", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("First name").fill("Asha");
  await page.getByLabel("Last name").fill("Rao");
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByLabel("Password", { exact: true }).fill("long-enough");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Code").fill("123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard/enrolled-courses");
  await expect(page.getByText("No courses yet")).toBeVisible();
});

test("choosing a new password", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("student@test.com");
  await page.getByRole("button", { name: "Send the link" }).click();
  await page.getByRole("link", { name: "Open the link from the email" }).click();
  await page.getByLabel("New password").fill("another-one");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL("**/login");
});

test("an instructor's pages load", async ({ page }) => {
  await logIn(page, "Instructor");
  for (const [path, heading] of [["my-courses", "Courses"], ["earnings", "Earnings"], ["settings", "Settings"]]) {
    await page.goto(`/dashboard/${path}`);
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await expect(page.getByText("did not load")).toHaveCount(0);
  }
});

test("an instructor adds a section to a course", async ({ page }) => {
  await logIn(page, "Instructor");
  await page.goto("/dashboard/edit-course/two-pointers?step=2");
  await page.getByLabel(/section/i).last().fill("Practice week");
  await page.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByText("Practice week")).toBeVisible();
});

test("guest mode needs no account", async ({ page }) => {
  await page.goto("/guest");
  await page.locator("main").getByRole("button", { name: /^Student/ }).click();
  await expect(page.getByText("Guest mode with sample data")).toBeVisible();
});
