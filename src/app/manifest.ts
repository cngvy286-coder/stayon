import type { MetadataRoute } from "next";

import { BRAND_COLOR } from "@/lib/brand/appIcon";

/**
 * Web app manifest: lets people add STAYON to the home screen as its own app.
 * iPhone only allows Web Push (Task 4.3) for sites opened this way.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "STAYON — Quản lý thời gian & tập trung",
    short_name: "STAYON",
    description: "Thời khóa biểu, nhắc việc và chế độ tập trung.",
    lang: "vi",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: BRAND_COLOR,
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
