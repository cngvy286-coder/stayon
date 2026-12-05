import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/buttonStyles";

export const CALENDAR_EXPORT_URL = "/api/calendar/export";

/**
 * "Tải lịch (.ics)" on the Thời khóa biểu page (Task 12.1): downloads the timetable and task
 * deadlines for Google Calendar / phone calendars. A plain link: the file comes from a GET route.
 */
export function ExportCalendarButton() {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <a
        href={CALENDAR_EXPORT_URL}
        download="stayon.ics"
        aria-describedby="calendar-export-hint"
        className={buttonClasses("secondary")}
      >
        <Icon name="download" className="size-4" />
        Tải lịch (.ics)
      </a>
      <p id="calendar-export-hint" className="max-w-xs text-xs text-ink-muted sm:text-right">
        Nhập vào Google Calendar: ⚙ Cài đặt → Nhập và xuất. Muốn lịch tự cập nhật: Cài đặt → Đồng bộ
        lịch.
      </p>
    </div>
  );
}
