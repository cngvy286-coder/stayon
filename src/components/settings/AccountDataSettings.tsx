import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/buttonStyles";

export const ACCOUNT_EXPORT_URL = "/api/account/export";
export const ACCOUNT_EXCEL_URL = "/api/account/export?format=xlsx";

/** Cài đặt → "Dữ liệu của bạn": download everything as one JSON file (Task 15.3). */
export function AccountDataSettings() {
  return (
    <section
      aria-labelledby="account-data-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id="account-data-title" className="text-lg font-semibold">
          Dữ liệu của bạn
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Tải một bản sao toàn bộ dữ liệu STAYON của bạn (hồ sơ, lịch, công việc, việc con, luật
          chặn web, phiên tập trung) ra file Excel (mỗi loại một sheet, dễ xem) hoặc file JSON (cho
          máy đọc). File chỉ có dữ liệu của bạn, không chứa mật khẩu hay khóa bí mật.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {/* Plain links: the route answers with a file download, no page change. */}
        <a href={ACCOUNT_EXCEL_URL} download className={buttonClasses("primary")}>
          <Icon name="download" className="size-4" />
          Tải bản Excel
        </a>
        <a href={ACCOUNT_EXPORT_URL} download className={buttonClasses("secondary")}>
          <Icon name="download" className="size-4" />
          Tải bản JSON
        </a>
      </div>
    </section>
  );
}
