import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CalendarFeedSettings } from "./CalendarFeedSettings";

const { createCalendarFeed, deleteCalendarFeed } = vi.hoisted(() => ({
  createCalendarFeed: vi.fn(),
  deleteCalendarFeed: vi.fn(),
}));
vi.mock("@/app/(app)/settings/actions", () => ({ createCalendarFeed, deleteCalendarFeed }));

const URL = "https://stayon-vert.vercel.app/api/calendar/feed/" + "x".repeat(43) + ".ics";
const VN = "Asia/Ho_Chi_Minh";

beforeEach(() => {
  createCalendarFeed.mockReset().mockResolvedValue({ ok: true, url: URL });
  deleteCalendarFeed.mockReset().mockResolvedValue({ ok: true });
});

describe("CalendarFeedSettings", () => {
  it("makes a link and shows it once with copy and how-to", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<CalendarFeedSettings createdAt={null} timeZone={VN} />);
    expect(screen.getByText(/Chưa bật/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tạo link đồng bộ" }));
    expect(createCalendarFeed).toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Link đồng bộ lịch" })).toHaveValue(URL);
    expect(screen.getByText(/link chỉ hiện một lần/)).toBeInTheDocument();
    expect(screen.getByText(/Từ URL/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sao chép" }));
    expect(writeText).toHaveBeenCalledWith(URL);
    expect(screen.getByRole("button", { name: "Đã sao chép ✓" })).toBeInTheDocument();
  });

  it("shows an existing link's date and asks before replacing it", async () => {
    const user = userEvent.setup();
    render(<CalendarFeedSettings createdAt="2026-12-05T03:00:00.000Z" timeZone={VN} />);
    expect(screen.getByText(/Đồng bộ đang bật/)).toBeInTheDocument();
    expect(screen.getByText(/10:00/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tạo link mới" }));
    expect(createCalendarFeed).not.toHaveBeenCalled();
    expect(screen.getByText(/Link cũ ngừng hoạt động ngay/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Không" }));
    expect(createCalendarFeed).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Tạo link mới" }));
    await user.click(screen.getAllByRole("button", { name: "Tạo link mới" }).at(-1)!);
    expect(createCalendarFeed).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("textbox", { name: "Link đồng bộ lịch" })).toHaveValue(URL);
  });

  it("turns syncing off after confirming", async () => {
    const user = userEvent.setup();
    render(<CalendarFeedSettings createdAt="2026-12-05T03:00:00.000Z" timeZone={VN} />);
    await user.click(screen.getByRole("button", { name: "Tắt đồng bộ" }));
    await user.click(screen.getAllByRole("button", { name: "Tắt đồng bộ" }).at(-1)!);
    expect(deleteCalendarFeed).toHaveBeenCalled();
  });

  it("shows the error when saving fails", async () => {
    createCalendarFeed.mockResolvedValue({
      ok: false,
      message: "Không lưu được link đồng bộ. Vui lòng thử lại.",
    });
    const user = userEvent.setup();
    render(<CalendarFeedSettings createdAt={null} timeZone={VN} />);
    await user.click(screen.getByRole("button", { name: "Tạo link đồng bộ" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Không lưu được link đồng bộ.");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
