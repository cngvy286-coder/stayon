import { ImageResponse } from "next/og";

/** STAYON brand colour (brand-600 in globals.css). */
export const BRAND_COLOR = "#5048e5";

/**
 * The STAYON app icon: a white "S" on the brand colour, drawn at `size` pixels.
 * ImageResponse only understands inline styles, so this file can't use Tailwind.
 */
export function appIcon(size: number) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_COLOR,
        color: "#ffffff",
        fontSize: Math.round(size * 0.62),
        fontWeight: 700,
        fontFamily: "sans-serif",
      }}
    >
      S
    </div>,
    { width: size, height: size },
  );
}
