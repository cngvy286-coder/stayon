"use client";

import { Icon } from "@/components/ui/Icon";
import { useExtensionStatus } from "@/hooks/useExtensionStatus";
import { EXTENSION_GUIDE_URL } from "@/lib/focus/extensionGuide";

/**
 * Under the Focus page title:
 * - extension found → a small "đang hoạt động" line
 * - not found → how to install it (rules only block sites with the extension)
 * - while checking (under a second) → nothing, so installed users never see the banner flash
 */
export function ExtensionStatus() {
  const status = useExtensionStatus();

  if (status === "checking") return null;

  if (status === "installed") {
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-medium text-teal-700">
        <Icon name="tick" className="size-4 shrink-0" />
        Tiện ích STAYON Focus đang hoạt động trên trình duyệt này.
      </p>
    );
  }

  return (
    <p className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
      <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-sky-600" />
      <span>
        Trang này lưu các luật chặn của bạn. Để <b>chặn thật</b> trên Chrome, hãy cài tiện ích{" "}
        <b>STAYON Focus</b> và đăng nhập cùng tài khoản: tiện ích tự đọc các luật đang bật ở đây
        (cập nhật ngay khi bạn đổi luật).{" "}
        <a
          href={EXTENSION_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          Cách cài tiện ích
        </a>
      </span>
    </p>
  );
}
