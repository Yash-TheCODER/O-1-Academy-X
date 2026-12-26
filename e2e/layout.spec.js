import { expect, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 } });

for (const path of ["/", "/catalog", "/courses/payments", "/cart", "/guest", "/login", "/about"]) {
  test(`${path} fits on a phone`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
