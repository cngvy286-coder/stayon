import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BlockRule } from "@/types/blockRule";

import { DURATIONS_KEY, FocusSession } from "./FocusSession";

const { setTaskStatus, recordFocusSession } = vi.hoisted(() => ({
  setTaskStatus: vi.fn(),
  recordFocusSession: vi.fn(),
}));
vi.mock("@/app/(app)/tasks/actions", () => ({ setTaskStatus, recordFocusSession }));
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const VN = "Asia/Ho_Chi_Minh";
/** Monday 23/11/2026, 09:00 in Vietnam. */
const NOW = "2026-11-23T02:00:00.000Z";
const task = {
  id: "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60",
  title: "Ôn thi Toán",
  note: "Chương 3",
  status: "todo" as const,
};
const rule = (overrides: Partial<BlockRule> = {}): BlockRule => ({
  id: "2c1d4f6a-9b8e-4a3d-8c2b-7e6f5a4b3c2d",
  domain: "youtube.com",
  days_of_week: [1, 2, 3, 4, 5],
  start_time: "08:00:00",
  end_time: "11:30:00",
  enabled: true,
  created_at: NOW,
  updated_at: NOW,
  ...overrides,
});

type Props = Parameters<typeof FocusSession>[0];

function renderSession(props: Partial<Props> = {}) {
  return render(
    <FocusSession
      task={task}
      rules={[rule()]}
      nowIso={NOW}
      timeZone={VN}
      chime={vi.fn()}
      {...props}
    />,
  );
}

const clock = () => screen.getByRole("timer");

beforeEach(() => {
  setTaskStatus.mockReset();
  setTaskStatus.mockResolvedValue({ ok: true });
  recordFocusSession.mockReset().mockResolvedValue({ ok: true });
  router.push.mockReset();
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("FocusSession", () => {
  it("shows the task, a 25:00 timer and the sites blocked now", () => {
    renderSession();

    expect(screen.getByRole("heading", { name: "Ôn thi Toán" })).toBeInTheDocument();
    expect(screen.getByText("Chương 3")).toBeInTheDocument();
    expect(clock()).toHaveTextContent("25:00");
    expect(screen.getByText("Phiên 1/4 · Tập trung")).toBeInTheDocument();
    expect(screen.getByText("youtube.com")).toBeInTheDocument();
    expect(screen.getByText("đến 11:30")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Thoát/ })).toHaveAttribute("href", "/tasks");
  });

  it("moves a to-do task to 'Đang làm' once", () => {
    const { rerender } = renderSession();
    rerender(<FocusSession task={task} rules={[]} nowIso={NOW} timeZone={VN} chime={vi.fn()} />);
    expect(setTaskStatus).toHaveBeenCalledTimes(1);
    expect(setTaskStatus).toHaveBeenCalledWith(task.id, "doing");
  });

  it("leaves a task that is already in progress alone", () => {
    renderSession({ task: { ...task, status: "doing" } });
    expect(setTaskStatus).not.toHaveBeenCalled();
  });

  it("says when nothing is blocked right now", () => {
    renderSession({ rules: [rule({ days_of_week: [6, 7] })] });
    expect(screen.getByText(/Không có trang nào bị chặn lúc này/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm luật chặn" })).toHaveAttribute("href", "/focus");
  });

  it("counts down, pauses, and rings at the end of a phase", async () => {
    vi.useFakeTimers({ now: new Date(NOW) });
    localStorage.setItem(DURATIONS_KEY, JSON.stringify({ focus: 1, shortBreak: 5, longBreak: 15 }));
    const chime = vi.fn();
    renderSession({ chime });
    expect(clock()).toHaveTextContent("01:00");

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(clock()).toHaveTextContent("00:40");
    expect(document.title).toBe("00:40 · Tập trung · STAYON");

    fireEvent.click(screen.getByRole("button", { name: "Tạm dừng" }));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(clock()).toHaveTextContent("00:40");

    fireEvent.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await act(() => vi.advanceTimersByTimeAsync(41_000));
    expect(chime).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Hết giờ tập trung 🎉");
    expect(screen.getByText("Nghỉ ngắn")).toBeInTheDocument();
    expect(clock()).toHaveTextContent("05:00");
    // The break waits for the user.
    expect(screen.getByRole("button", { name: "Bắt đầu" })).toBeInTheDocument();
  });

  it("records a finished focus phase once, with its minutes", async () => {
    vi.useFakeTimers({ now: new Date(NOW) });
    localStorage.setItem(DURATIONS_KEY, JSON.stringify({ focus: 1, shortBreak: 1, longBreak: 15 }));
    renderSession();

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(recordFocusSession).toHaveBeenCalledTimes(1);
    expect(recordFocusSession).toHaveBeenCalledWith(task.id, 1);

    // The break that follows is not focus time.
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(clock()).toHaveTextContent("01:00"); // back to a fresh focus phase
    expect(recordFocusSession).toHaveBeenCalledTimes(1);
  });

  it("doesn't record a skipped focus phase", () => {
    renderSession();
    fireEvent.click(screen.getByRole("button", { name: "Bỏ qua" }));
    expect(recordFocusSession).not.toHaveBeenCalled();
  });

  it("says so when the focus phase couldn't be saved, and keeps going", async () => {
    vi.useFakeTimers({ now: new Date(NOW) });
    localStorage.setItem(DURATIONS_KEY, JSON.stringify({ focus: 1, shortBreak: 5, longBreak: 15 }));
    recordFocusSession.mockResolvedValue({
      ok: false,
      message: "Chưa lưu được phiên tập trung này vào Thống kê.",
    });
    renderSession();

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu" }));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(
      screen.getByText(/Chưa lưu được phiên tập trung này vào Thống kê. Đồng hồ vẫn chạy/),
    ).toBeInTheDocument();
    expect(screen.getByText("Nghỉ ngắn")).toBeInTheDocument();
  });

  it("starts and pauses with the Space key", async () => {
    vi.useFakeTimers({ now: new Date(NOW) });
    renderSession();

    fireEvent.keyDown(window, { code: "Space", key: " " });
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(clock()).toHaveTextContent("24:58");
    fireEvent.keyDown(window, { code: "Space", key: " " });
    expect(screen.getByRole("button", { name: "Tiếp tục" })).toBeInTheDocument();
  });

  it("skips to the break and saves new durations", () => {
    renderSession();
    fireEvent.click(screen.getByRole("button", { name: "Bỏ qua" }));
    expect(screen.getByText("Nghỉ ngắn")).toBeInTheDocument();
    expect(clock()).toHaveTextContent("05:00");

    fireEvent.change(screen.getByLabelText("Nghỉ ngắn (phút)"), { target: { value: "10" } });
    expect(clock()).toHaveTextContent("10:00");
    expect(JSON.parse(localStorage.getItem(DURATIONS_KEY) ?? "{}")).toMatchObject({
      shortBreak: 10,
    });

    // Out of range: not saved.
    fireEvent.change(screen.getByLabelText("Nghỉ ngắn (phút)"), { target: { value: "500" } });
    expect(clock()).toHaveTextContent("10:00");
  });

  it("marks the task done and goes back to the task list", async () => {
    renderSession({ task: { ...task, status: "doing" } });
    fireEvent.click(screen.getByRole("button", { name: "Xong việc" }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/tasks"));
    expect(setTaskStatus).toHaveBeenCalledWith(task.id, "done");
  });

  it("shows the error and stays when saving fails", async () => {
    setTaskStatus.mockResolvedValue({ ok: false, message: "Không đổi được trạng thái." });
    renderSession({ task: { ...task, status: "doing" } });
    fireEvent.click(screen.getByRole("button", { name: "Xong việc" }));

    expect(await screen.findByText("Không đổi được trạng thái.")).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("has no background sound controls", () => {
    renderSession();
    expect(screen.queryByText("Âm thanh nền")).not.toBeInTheDocument();
  });

  it("hides the full-screen button where the browser can't do it", () => {
    renderSession();
    expect(screen.queryByRole("button", { name: /Toàn màn hình/ })).not.toBeInTheDocument();
  });
});
