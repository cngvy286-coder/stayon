import { appIcon } from "@/lib/brand/appIcon";

// Large enough for the install manifest (Android / Chrome); browsers scale it for tabs.
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return appIcon(size.width);
}
