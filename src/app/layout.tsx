import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";

import { ThemeSync } from "@/components/layout/ThemeSync";
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme/theme";

import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "STAYON — Quản lý thời gian & tập trung",
    template: "%s · STAYON",
  },
  description:
    "Lập thời khóa biểu, nhắc việc đúng lúc, theo dõi tiến độ và chặn website gây xao nhãng theo khung giờ.",
  // Opened from the iPhone home screen it runs as its own app (needed for push, Task 4.3).
  appleWebApp: { capable: true, title: "STAYON", statusBarStyle: "default" },
};

// Colour of the mobile browser bar; ThemeSync switches it with the theme (Task 11.1).
export const viewport: Viewport = { themeColor: THEME_COLORS.light };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The inline script sets data-theme before the first paint (Task 11.1), so React must accept
    // an <html> attribute it did not render.
    <html
      lang="vi"
      data-theme="light"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
