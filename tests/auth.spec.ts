import { type Page, expect, test } from "@playwright/test";

/** The browser itself must never talk to Supabase on these pages. */
function watchSupabaseCalls(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("supabase.co")) calls.push(request.url());
  });
  return calls;
}

test.describe("Đăng nhập", () => {
  test("empty form shows Vietnamese errors and stays on the page", async ({ page }) => {
    const calls = watchSupabaseCalls(page);
    await page.goto("/login");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
    await expect(page.getByText("Vui lòng nhập mật khẩu.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/login$/);
    expect(calls).toEqual([]);
  });

  test("a bad email keeps what was typed", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("khong-phai-email");
    await page.getByLabel("Mật khẩu").fill("bat-ky");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("khong-phai-email");
  });

  test("links to the other auth pages", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);

    await page.goto("/login");
    await page.getByRole("main").getByRole("link", { name: "Đăng ký" }).click();
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe("Đăng ký", () => {
  test("checks every field before creating an account", async ({ page }) => {
    const calls = watchSupabaseCalls(page);
    await page.goto("/register");
    await page.getByRole("button", { name: "Tạo tài khoản" }).click();

    await expect(page.getByText("Vui lòng nhập tên hiển thị.")).toBeVisible();
    await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
    await expect(page.getByText("Mật khẩu cần ít nhất 8 ký tự.")).toBeVisible();
    expect(calls).toEqual([]);
  });

  test("passwords must match", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Tên hiển thị").fill("Người thử");
    await page.getByLabel("Email").fill("e2e-chua-gui@example.com");
    await page.getByLabel("Mật khẩu", { exact: true }).fill("matkhau123");
    await page.getByLabel("Nhập lại mật khẩu").fill("matkhau456");
    await page.getByRole("button", { name: "Tạo tài khoản" }).click();

    await expect(page.getByText("Mật khẩu nhập lại không khớp.")).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe("Quên mật khẩu", () => {
  test("a bad email is refused", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { name: "Quên mật khẩu?" })).toBeVisible();
    await page.getByLabel("Email").fill("abc");
    await page.getByRole("button", { name: "Gửi link đặt lại mật khẩu" }).click();

    await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
  });
});
