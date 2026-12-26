import { test as base, expect } from "@playwright/test";

// Every test also fails when a page logs an error, or talks to a server it should not know about.
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const problems = [];
    page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && problems.push(`${page.url()}: ${message.text()}`));
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith("http") && url.origin !== baseURL) problems.push(`${page.url()} asked ${url.origin}`);
    });
    await use(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

export const logIn = async (page, account) => {
  await page.goto("/login");
  await page.getByRole("button", { name: account, exact: true }).click();
  await page.waitForURL("**/dashboard/**");
};
export const logOut = async (page) => {
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Log out" }).click();
};
export const buy = async (page, courseId) => {
  await page.goto(`/courses/${courseId}`);
  await page.getByRole("button", { name: "Buy now" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Pay ₹/ }).click();
  await page.waitForURL("**/dashboard/enrolled-courses");
};
