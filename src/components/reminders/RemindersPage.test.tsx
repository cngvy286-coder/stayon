import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CustomReminderView, UpcomingDay } from "@/lib/reminders/page";

import { AddReminderButton } from "./AddReminderButton";
import { CustomReminderList } from "./CustomReminderList";
import { UpcomingReminders } from "./UpcomingReminders";

// The real Server Actions talk to Supabase; tests decide what they return.
const { createReminder, updateReminder, deleteReminder } = vi.hoisted(() => ({
  createReminder: vi.fn(),
  updateReminder: vi.fn(),
  deleteReminder: vi.fn(),
}));
vi.mock("@/app/(app)/reminders/actions", () => ({
  createReminder,
  updateReminder,
  deleteReminder,
}));

beforeEach(() => {
  createReminder.mockReset().mockResolvedValue({ status: "success" });
  updateReminder.mockReset().mockResolvedValue({ status: "success" });
  deleteReminder.mockReset().mockResolvedValue({ ok: true });
});

describe("AddReminderButton", () => {
  it("opens a form pre-filled with the next hour and sends it", async () => {
    const user = userEvent.setup();
    render(<AddReminderButton defaultDate="2026-12-09" defaultTime="17:00" />);

    await user.click(screen.getByRole("button", { name: "Thêm nhắc nhở" }));
    expect(screen.getByLabelText("Ngày")).toHaveValue("2026-12-09");
    expect(screen.getByLabelText("Giờ")).toHaveValue("17:00");
    expect(screen.getByLabelText("Lặp lại")).toHaveValue("");

    await user.type(screen.getByLabelText("Nhắc gì"), "Uống nước");
    await user.selectOptions(screen.getByLabelText("Lặp lại"), "Hằng ngày");
    await user.click(screen.getByRole("button", { name: "Lưu nhắc nhở" }));

    expect(createReminder).toHaveBeenCalledTimes(1);
    const sent = createReminder.mock.calls[0][1] as FormData;
    expect(Object.fromEntries(sent)).toMatchObject({
      title: "Uống nước",
      date: "2026-12-09",
      time: "17:00",
      repeat: "daily",
    });
  });

  it("shows the server's error and keeps what was typed", async () => {
    createReminder.mockResolvedValue({
      status: "error",
      fieldErrors: { time: "Thời gian này đã qua. Chọn một lúc sau bây giờ." },
      values: { title: "Uống nước", date: "2026-12-09", time: "08:00", repeat: "", note: "" },
    });
    const user = userEvent.setup();
    render(<AddReminderButton defaultDate="2026-12-09" defaultTime="17:00" />);

    await user.click(screen.getByRole("button", { name: "Thêm nhắc nhở" }));
    await user.type(screen.getByLabelText("Nhắc gì"), "Uống nước");
    await user.click(screen.getByRole("button", { name: "Lưu nhắc nhở" }));

    expect(
      await screen.findByText("Thời gian này đã qua. Chọn một lúc sau bây giờ."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nhắc gì")).toHaveValue("Uống nước");
  });
});

const daily: CustomReminderView = {
  id: "r1",
  title: "Uống nước",
  note: "Một cốc to",
  date: "2026-12-01",
  time: "15:00",
  repeat: "daily",
  schedule: "15:00 · Hằng ngày",
  next: "Lần tới: Ngày mai 15:00",
  past: false,
};

describe("CustomReminderList", () => {
  it("explains what to do when there is none", () => {
    render(<CustomReminderList reminders={[]} />);
    expect(screen.getByText(/chưa có nhắc nhở riêng nào/)).toBeInTheDocument();
  });

  it("lists each reminder with its schedule and marks passed ones", () => {
    render(
      <CustomReminderList
        reminders={[
          daily,
          {
            ...daily,
            id: "r2",
            title: "Họp lớp",
            repeat: "",
            schedule: "19:00, Thứ Hai, 07/12/2026",
            next: null,
            past: true,
            note: null,
          },
        ]}
      />,
    );

    expect(screen.getByText("Uống nước")).toBeInTheDocument();
    expect(screen.getByText(/15:00 · Hằng ngày/)).toHaveTextContent("Lần tới: Ngày mai 15:00");
    expect(screen.getByText("Một cốc to")).toBeInTheDocument();
    expect(screen.getByText("Họp lớp")).toHaveTextContent("Đã qua");
  });

  it("edits a reminder in a pre-filled form and can delete it", async () => {
    const user = userEvent.setup();
    render(<CustomReminderList reminders={[daily]} />);

    await user.click(screen.getByRole("button", { name: "Sửa nhắc nhở Uống nước" }));
    const dialog = screen.getByRole("dialog", { name: "Sửa nhắc nhở" });
    expect(within(dialog).getByLabelText("Nhắc gì")).toHaveValue("Uống nước");
    expect(within(dialog).getByLabelText("Lặp lại")).toHaveValue("daily");

    await user.click(within(dialog).getByRole("button", { name: "Lưu thay đổi" }));
    expect(updateReminder).toHaveBeenCalledWith("r1", expect.anything(), expect.any(FormData));

    await user.click(screen.getByRole("button", { name: "Sửa nhắc nhở Uống nước" }));
    await user.click(screen.getByRole("button", { name: "Xóa nhắc nhở" }));
    expect(screen.getByText(/mọi lần lặp sau/)).toBeInTheDocument();
  });
});

describe("UpcomingReminders", () => {
  it("says so when nothing is coming up", () => {
    render(<UpcomingReminders days={[]} />);
    expect(screen.getByText(/Không có nhắc nhở nào trong 7 ngày tới/)).toBeInTheDocument();
  });

  it("groups by day and labels where each reminder comes from", () => {
    const days: UpcomingDay[] = [
      {
        dayKey: "2026-12-09",
        label: "Hôm nay",
        items: [
          {
            id: "event:e1:x",
            fireAt: "",
            time: "18:45",
            title: "Sắp đến: Tiếng Anh",
            body: "19:00 – 20:30 · bắt đầu sau 15 phút",
            href: "/schedule?week=2026-12-09",
            source: "event",
          },
          {
            id: "custom:r1:x",
            fireAt: "",
            time: "20:00",
            title: "Uống nước",
            body: "Nhắc lúc 20:00",
            href: "/reminders",
            source: "custom",
          },
        ],
      },
    ];
    render(<UpcomingReminders days={days} />);

    const today = screen.getByRole("region", { name: "Hôm nay" });
    const links = within(today).getAllByRole("link");
    expect(links[0]).toHaveTextContent("18:45Sắp đến: Tiếng Anh");
    expect(links[0]).toHaveTextContent("Lịch");
    expect(links[0]).toHaveAttribute("href", "/schedule?week=2026-12-09");
    expect(links[1]).toHaveTextContent("Nhắc riêng");
  });
});
