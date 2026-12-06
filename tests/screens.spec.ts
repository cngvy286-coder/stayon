import { devices, test } from "@playwright/test";

/**
 * Screenshots of the public pages for a person to look at (npm run e2e:screens). Saved in
 * test-results/screens/, which is not committed. Nothing is compared automatically.
 */
const PAGES = [
  { name: "trang-chu", path: "/" },
  { name: "dang-nhap", path: "/login" },
  { name: "dang-ky", path: "/register" },
  { name: "quen-mat-khau", path: "/forgot-password" },
];
const SIZES = [
  { name: "may-tinh", viewport: { width: 1280, height: 800 } },
  { name: "dien-thoai", viewport: devices["Pixel 7"].viewport },
];
const THEMES = ["light", "dark"] as const;

for (const theme of THEMES) {
  for (const size of SIZES) {
    test(`ảnh chụp ${theme} · ${size.name}`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem("stayon-theme", value), theme);
      await page.setViewportSize(size.viewport);
      for (const { name, path } of PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.screenshot({
          path: `test-results/screens/${name}-${size.name}-${theme}.png`,
          fullPage: true,
        });
      }
    });
  }
}
