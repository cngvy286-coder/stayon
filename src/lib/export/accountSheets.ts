import { PRIORITY_STYLES, REPEAT_LABELS, STATUS_LABELS } from "@/components/tasks/taskLabels";
import type { AccountExport } from "@/lib/data/accountExport";
import { CUSTOM_REPEAT_LABELS } from "@/lib/reminders/custom";
import { isoWeekdayLabel } from "@/lib/utils/date";
import type { TaskPriority, TaskRepeat, TaskStatus } from "@/types/task";

import type { Cell, Sheet } from "./xlsx";

type Row = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const count = (value: unknown): number | null => (typeof value === "number" ? value : null);

/** "08/12/2026 07:00" in the user's time zone; empty when there is no time. */
export function formatDateTime(value: unknown, timeZone: string): string {
  if (typeof value !== "string" || !value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

/**
 * The same time as two cells, ["08/12/2026", "07:00"], so Excel can sort and filter by date
 * and by hour separately. Both empty when there is no time.
 */
export function splitDateTime(value: unknown, timeZone: string): [string, string] {
  const formatted = formatDateTime(value, timeZone);
  if (!formatted) return ["", ""];
  const [date, time] = formatted.split(" ");
  return [date, time];
}

/** Headers "<label> - Ngày" and "<label> - Giờ" for a time split in two columns. */
const dateTimeHeaders = (label: string) => [`${label} - Ngày`, `${label} - Giờ`];

/** "2026-12-31" -> "31/12/2026". */
function formatDate(value: unknown): string {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

/** ISO weekdays [1, 3] -> "T2, T4"; Sunday (7) last as "CN". */
function formatWeekdays(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return value
    .filter((day): day is number => typeof day === "number")
    .sort((a, b) => a - b)
    .map(isoWeekdayLabel)
    .join(", ");
}

/** "08:30:00" -> "08:30". */
const formatTime = (value: unknown) => text(value).slice(0, 5);

function label<K extends string>(labels: Record<K, string>, value: unknown): string {
  return typeof value === "string" && value in labels ? labels[value as K] : text(value);
}

const STATUS = STATUS_LABELS as Record<TaskStatus, string>;
const PRIORITY = Object.fromEntries(
  Object.entries(PRIORITY_STYLES).map(([key, style]) => [key, style.label]),
) as Record<TaskPriority, string>;
const REPEAT = Object.fromEntries(
  Object.entries(REPEAT_LABELS).map(([key, value]) => [key, value.option]),
) as Record<TaskRepeat, string>;

function sheet(name: string, header: string[], rows: Row[], toCells: (row: Row) => Cell[]): Sheet {
  return { name, rows: [header, ...rows.map(toCells)] };
}

/**
 * The data export as Excel sheets (Task 15.3): one sheet per kind, Vietnamese headings and values,
 * times converted to the user's time zone. Ids are left out; tasks are named instead.
 */
export function accountSheets(data: AccountExport, timeZone: string): Sheet[] {
  const taskTitles = new Map(data.tasks.map((task) => [task.id, text(task.title)]));
  const taskTitle = (id: unknown) => (typeof id === "string" ? (taskTitles.get(id) ?? "") : "");

  const overview: Sheet = {
    name: "Tổng quan",
    rows: [
      ["Mục", "Giá trị"],
      ["Ứng dụng", "STAYON"],
      ["Ngày tải", formatDateTime(data.exportedAt, timeZone)],
      ["Tên hiển thị", text(data.profile?.display_name)],
      ["Múi giờ", timeZone],
      ["Tham gia từ", formatDateTime(data.profile?.created_at, timeZone)],
      ...Object.entries(data.summary).map(([name, total]): Cell[] => [
        `Số ${name.toLowerCase()}`,
        total,
      ]),
      ...(data.unavailable.length > 0
        ? [["Không đọc được", data.unavailable.join(", ")] as Cell[]]
        : []),
    ],
  };

  return [
    overview,
    sheet(
      "Lịch",
      [
        "Tên",
        ...dateTimeHeaders("Bắt đầu"),
        ...dateTimeHeaders("Kết thúc"),
        "Lặp lại vào",
        "Lặp đến ngày",
        "Nhắc trước (phút)",
        "Ghi chú",
      ],
      data.events,
      (row) => [
        text(row.title),
        ...splitDateTime(row.start_at, timeZone),
        ...splitDateTime(row.end_at, timeZone),
        formatWeekdays(row.repeat_days) || "Không lặp",
        formatDate(row.repeat_until),
        count(row.remind_before_minutes),
        text(row.note),
      ],
    ),
    sheet(
      "Công việc",
      [
        "Công việc",
        "Trạng thái",
        ...dateTimeHeaders("Hoàn thành"),
        ...dateTimeHeaders("Hạn chót"),
        "Ưu tiên",
        "Lặp lại",
        "Nhắc trước (phút)",
        "Ghi chú",
        ...dateTimeHeaders("Tạo"),
      ],
      data.tasks,
      (row) => [
        text(row.title),
        label(STATUS, row.status),
        ...splitDateTime(row.completed_at, timeZone),
        ...splitDateTime(row.due_at, timeZone),
        label(PRIORITY, row.priority),
        row.repeat ? label(REPEAT, row.repeat) : "Không lặp",
        count(row.remind_before_minutes),
        text(row.note),
        ...splitDateTime(row.created_at, timeZone),
      ],
    ),
    sheet("Việc con", ["Công việc", "Bước", "Đã xong"], data.taskSteps, (row) => [
      taskTitle(row.task_id),
      text(row.title),
      row.done === true ? "Có" : "Chưa",
    ]),
    sheet(
      "Luật chặn web",
      ["Trang web", "Các ngày", "Từ", "Đến", "Đang bật"],
      data.blockRules,
      (row) => [
        text(row.domain),
        formatWeekdays(row.days_of_week),
        formatTime(row.start_time),
        formatTime(row.end_time),
        row.enabled === false ? "Tắt" : "Bật",
      ],
    ),
    sheet(
      "Phiên tập trung",
      [...dateTimeHeaders("Kết thúc"), "Số phút", "Công việc"],
      data.focusSessions,
      (row) => [
        ...splitDateTime(row.ended_at, timeZone),
        count(row.minutes),
        taskTitle(row.task_id),
      ],
    ),
    sheet(
      "Nhắc nhở riêng",
      ["Nhắc gì", ...dateTimeHeaders("Lần đầu"), "Lặp lại", "Ghi chú"],
      data.customReminders,
      (row) => [
        text(row.title),
        ...splitDateTime(row.remind_at, timeZone),
        row.repeat ? label(CUSTOM_REPEAT_LABELS, row.repeat) : "Không lặp",
        text(row.note),
      ],
    ),
    sheet(
      "Thiết bị thông báo",
      ["Trình duyệt", ...dateTimeHeaders("Bật từ")],
      data.notificationDevices,
      (row) => [text(row.user_agent), ...splitDateTime(row.created_at, timeZone)],
    ),
  ];
}
