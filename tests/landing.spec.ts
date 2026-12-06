import { expect, test } from "@playwright/test";

test.describe("Trang chủ", () => {
  test("shows the hero, the features and the steps", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/STAYON/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Giữ nhịp học tập và làm việc/ }),
    ).toBeVisible();
    for (const feature of [
      "Thời khóa biểu",
      "Công việc & tiến độ",
      "Nhắc nhở đúng lúc",
      "Chế độ tập trung",
    ]) {
      await expect(page.getByRole("heading", { level: 3, name: feature })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Bắt đầu trong 3 bước" })).toBeVisible();
  });

  test("'Bắt đầu miễn phí' opens the sign-up page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Bắt đầu miễn phí" }).click();

    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole("heading", { name: "Tạo tài khoản STAYON" })).toBeVisible();
  });

  test("'Đăng nhập' in the header opens the sign-in page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Chào mừng trở lại" })).toBeVisible();
  });

  test("has no sideways scrolling", async ({ page }) => {
    for (const path of ["/", "/login", "/register", "/forgot-password"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("Trang cần đăng nhập", () => {
  for (const path of ["/dashboard", "/schedule", "/tasks", "/reminders", "/focus", "/settings"]) {
    test(`${path} sends a signed-out visitor to the sign-in page`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(`/login?next=${encodeURIComponent(path)}`);
      await expect(page.getByRole("heading", { name: "Chào mừng trở lại" })).toBeVisible();
    });
  }

  test("keeps the query string for after signing in", async ({ page }) => {
    await page.goto("/schedule?week=2026-12-07");

    await expect(page).toHaveURL(`/login?next=${encodeURIComponent("/schedule?week=2026-12-07")}`);
  });
});
