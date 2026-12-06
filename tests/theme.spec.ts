import { type Page, expect, test } from "@playwright/test";

const LIGHT_CANVAS = "rgb(248, 248, 252)";
const DARK_CANVAS = "rgb(18, 17, 38)";

const html = (page: Page) => page.locator("html");
const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe("Giao diện sáng / tối", () => {
  test("☾ switches to dark, and it is kept after a reload", async ({ page }) => {
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await background(page)).toBe(LIGHT_CANVAS);

    await page.getByRole("button", { name: "Chuyển sang giao diện tối" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await background(page)).toBe(DARK_CANVAS);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#121126");

    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Chuyển sang giao diện sáng" })).toBeVisible();

    await page.getByRole("button", { name: "Chuyển sang giao diện sáng" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
  });

  test("the toggle on the sign-in page works too", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Chuyển sang giao diện tối" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");

    // Same choice on the next page: it is saved in this browser.
    await page.goto("/register");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });

  test("dark is set before the app's JavaScript runs (no white flash)", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("stayon-theme", "dark"));
    // Block the app's scripts: only the small inline script in <head> can set the theme.
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.goto("/");

    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await background(page)).toBe(DARK_CANVAS);
  });

  test.describe("'Theo máy' on a device set to dark", () => {
    test.use({ colorScheme: "dark" });

    test("follows the device when nothing was chosen", async ({ page }) => {
      await page.goto("/");
      await expect(html(page)).toHaveAttribute("data-theme", "dark");
    });

    test("a saved 'Sáng' wins over the device", async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("stayon-theme", "light"));
      await page.goto("/");
      await expect(html(page)).toHaveAttribute("data-theme", "light");
    });
  });
});
