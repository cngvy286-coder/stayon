import { appIcon } from "@/lib/brand/appIcon";

// iPhone home-screen icon (Task 4.3: push on iOS needs STAYON added to the home screen).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIcon(size.width);
}
