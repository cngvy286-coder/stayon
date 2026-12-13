import { describe, expect, it } from "vitest";

import type { AccountExport } from "@/lib/data/accountExport";

import { accountSheets, formatDateTime, splitDateTime } from "./accountSheets";

const VN = "Asia/Ho_Chi_Minh";

const DATA: AccountExport = {
  app: "STAYON",
  exportedAt: "2026-12-08T13:00:00.000Z",
  note: "",
  profile: { display_name: "Vy", timezone: VN, created_at: "2026-11-27T01:00:00.000Z" },
  summary: { Lịch: 1, "Công việc": 1 },
  unavailable: [],
  events: [
    {
      id: "e1",
      title: "Đi học",
      note: null,
      start_at: "2026-12-08T00:00:00.000Z",
      end_at: "2026-12-08T05:00:00.000Z",
      repeat_days: [5, 1, 7],
      repeat_until: "2026-12-31",
      remind_before_minutes: 15,
    },
  ],
  tasks: [
    {
      id: "t1",
      title: "Nộp báo cáo",
      status: "doing",
      priority: "high",
      due_at: "2026-12-09T10:00:00.000Z",
      completed_at: null,
      repeat: "weekly",
      remind_before_minutes: null,
      note: "Gửi cô",
      created_at: "2026-12-01T02:00:00.000Z",
    },
  ],
  taskSteps: [{ id: "s1", task_id: "t1", title: "Viết mở bài", done: true }],
  blockRules: [
    {
      domain: "facebook.com",
      days_of_week: [1, 2, 3, 4, 5],
      start_time: "08:00:00",
      end_time: "17:30:00",
      enabled: true,
    },
  ],
  focusSessions: [{ id: "f1", task_id: "t1", minutes: 25, ended_at: "2026-12-08T03:25:00.000Z" }],
  customReminders: [
    {
      id: "r1",
      title: "Uống nước",
      note: "Một cốc to",
      remind_at: "2026-12-09T08:00:00.000Z",
      repeat: "daily",
    },
  ],
  notificationDevices: [{ user_agent: "Chrome trên Windows", created_at: "2026-12-08T12:00:00Z" }],
};

const sheetRows = (name: string) =>
  accountSheets(DATA, VN).find((sheet) => sheet.name === name)!.rows;

describe("formatDateTime", () => {
  it("shows the local date and 24-hour time", () => {
    expect(formatDateTime("2026-12-08T13:05:00.000Z", VN)).toBe("08/12/2026 20:05");
    expect(formatDateTime("2026-12-08T17:00:00.000Z", VN)).toBe("09/12/2026 00:00");
    expect(formatDateTime(null, VN)).toBe("");
    expect(formatDateTime("not a date", VN)).toBe("");
  });

  it("splits into a date cell and a time cell", () => {
    expect(splitDateTime("2026-12-08T13:05:00.000Z", VN)).toEqual(["08/12/2026", "20:05"]);
    expect(splitDateTime(null, VN)).toEqual(["", ""]);
  });
});

describe("accountSheets", () => {
  it("makes one sheet per kind, overview first", () => {
    expect(accountSheets(DATA, VN).map((sheet) => sheet.name)).toEqual([
      "Tổng quan",
      "Lịch",
      "Công việc",
      "Việc con",
      "Luật chặn web",
      "Phiên tập trung",
      "Nhắc nhở riêng",
      "Thiết bị thông báo",
    ]);
  });

  it("summarises the export on the overview", () => {
    expect(sheetRows("Tổng quan")).toEqual([
      ["Mục", "Giá trị"],
      ["Ứng dụng", "STAYON"],
      ["Ngày tải", "08/12/2026 20:00"],
      ["Tên hiển thị", "Vy"],
      ["Múi giờ", VN],
      ["Tham gia từ", "27/11/2026 08:00"],
      ["Số lịch", 1],
      ["Số công việc", 1],
    ]);
  });

  it("writes events in local time with weekday names", () => {
    expect(sheetRows("Lịch")[0].slice(0, 5)).toEqual([
      "Tên",
      "Bắt đầu - Ngày",
      "Bắt đầu - Giờ",
      "Kết thúc - Ngày",
      "Kết thúc - Giờ",
    ]);
    expect(sheetRows("Lịch")[1]).toEqual([
      "Đi học",
      "08/12/2026",
      "07:00",
      "08/12/2026",
      "12:00",
      "T2, T6, CN",
      "31/12/2026",
      15,
      "",
    ]);
  });

  it("translates task status, priority and repeat to Vietnamese", () => {
    expect(sheetRows("Công việc")[0]).toEqual([
      "Công việc",
      "Trạng thái",
      "Hoàn thành - Ngày",
      "Hoàn thành - Giờ",
      "Hạn chót - Ngày",
      "Hạn chót - Giờ",
      "Ưu tiên",
      "Lặp lại",
      "Nhắc trước (phút)",
      "Ghi chú",
      "Tạo - Ngày",
      "Tạo - Giờ",
    ]);
    expect(sheetRows("Công việc")[1]).toEqual([
      "Nộp báo cáo",
      "Đang làm",
      "",
      "",
      "09/12/2026",
      "17:00",
      "Cao",
      "Hằng tuần",
      null,
      "Gửi cô",
      "01/12/2026",
      "09:00",
    ]);
  });

  it("names the task instead of showing ids", () => {
    expect(sheetRows("Việc con")[1]).toEqual(["Nộp báo cáo", "Viết mở bài", "Có"]);
    expect(sheetRows("Phiên tập trung")[1]).toEqual(["08/12/2026", "10:25", 25, "Nộp báo cáo"]);
  });

  it("writes block rules and devices readably", () => {
    expect(sheetRows("Luật chặn web")[1]).toEqual([
      "facebook.com",
      "T2, T3, T4, T5, T6",
      "08:00",
      "17:30",
      "Bật",
    ]);
    expect(sheetRows("Nhắc nhở riêng")[1]).toEqual([
      "Uống nước",
      "09/12/2026",
      "15:00",
      "Hằng ngày",
      "Một cốc to",
    ]);
    expect(sheetRows("Thiết bị thông báo")[1]).toEqual([
      "Chrome trên Windows",
      "08/12/2026",
      "19:00",
    ]);
  });
});
