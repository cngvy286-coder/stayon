import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expandRecurringEvents } from "@/lib/schedule/recurrence";
import { buildWeekLayout } from "@/lib/schedule/weekLayout";
import type { CalendarEvent } from "@/types/event";

import { WeekGrid } from "./WeekGrid";

// The real Server Actions talk to Supabase; tests decide what they return.
const { moveEvent, updateEvent, deleteEvent } = vi.hoisted(() => ({
  moveEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));
vi.mock("@/app/(app)/schedule/actions", () => ({ moveEvent, updateEvent, deleteEvent }));

const VN = "Asia/Ho_Chi_Minh";
const WEEK = "2026-11-30"; // Monday

const base = { note: null, color: "brand", repeat_days: null, repeat_until: null } as const;
const math: CalendarEvent = {
  ...base,
  id: "00000000-0000-4000-8000-000000000001",
  title: "Toán",
  start_at: "2026-11-30T01:00:00.000Z", // Mon 08:00 – 09:30 in Vietnam
  end_at: "2026-11-30T02:30:00.000Z",
  remind_before_minutes: null,
};
const yoga: CalendarEvent = {
  ...base,
  id: "00000000-0000-4000-8000-000000000002",
  title: "Yoga",
  start_at: "2026-11-30T11:00:00.000Z", // Mon + Wed 18:00 – 19:00
  end_at: "2026-11-30T12:00:00.000Z",
  repeat_days: [1, 3],
  remind_before_minutes: null,
};
const night: CalendarEvent = {
  ...base,
  id: "00000000-0000-4000-8000-000000000003",
  title: "Trực đêm",
  start_at: "2026-12-01T16:00:00.000Z", // Tue 23:00 – Wed 01:00
  end_at: "2026-12-01T18:00:00.000Z",
  remind_before_minutes: null,
};

function renderGrid(events: CalendarEvent[] = [math, yoga, night]) {
  const layout = buildWeekLayout(expandRecurringEvents(events, WEEK, VN), WEEK, VN);
  return render(<WeekGrid layout={layout} todayKey={WEEK} timeZone={VN} />);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

// jsdom has no layout. The night event makes the grid run 00:00 – 24:00; pretend each day column
// is 1440 px tall (1 px = 1 minute) and the columns sit at x = 100, 200, … 700.
const DAY_KEYS = [
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
  "2026-12-05",
  "2026-12-06",
];
const dayX = (key: string) => (DAY_KEYS.indexOf(key) + 1) * 100;
const OUTSIDE_X = 5000;

beforeEach(() => {
  moveEvent.mockReset().mockResolvedValue({ ok: true });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    height: 1440,
  } as DOMRect);
  document.elementFromPoint = (x: number) =>
    document.querySelector(`[data-drop-day="${DAY_KEYS[x / 100 - 1]}"]`) ?? document.body;
});
afterEach(() => vi.restoreAllMocks());

const pointer = (clientX: number, clientY: number) => ({
  clientX,
  clientY,
  button: 0,
  pointerId: 1,
});
const eventButton = (name: string) => screen.getByRole("button", { name: `Sửa lịch: ${name}` });

function drag(target: Element, from: [number, number], to: [number, number]) {
  fireEvent.pointerDown(target, pointer(...from));
  act(() => {
    fireEvent.pointerMove(window, pointer(...to));
  });
}
function release(at: [number, number]) {
  act(() => {
    fireEvent.pointerUp(window, pointer(...at));
  });
}

describe("WeekGrid drag and drop (Task 14.1)", () => {
  it("moves an event to another day and time, snapping to 15 minutes, and saves it", () => {
    const save = deferred<{ ok: true }>();
    moveEvent.mockReturnValue(save.promise);
    renderGrid();

    drag(eventButton("Toán, 08:00 – 09:30"), [dayX(WEEK), 500], [dayX("2026-12-02"), 577]);
    expect(screen.getByTestId("drag-preview")).toHaveTextContent("09:15 – 10:45");
    release([dayX("2026-12-02"), 577]);

    expect(moveEvent).toHaveBeenCalledWith(math.id, {
      date: "2026-12-02",
      startMinutes: 555,
      endMinutes: 645,
    });
    // Shown at the new place before the server answers.
    expect(eventButton("Toán, 09:15 – 10:45")).toBeInTheDocument();
    expect(screen.queryByTestId("drag-preview")).not.toBeInTheDocument();
    expect(
      screen.getByText("Đã dời “Toán” sang Thứ Tư, 02/12/2026, 09:15 – 10:45."),
    ).toBeInTheDocument();
    save.resolve({ ok: true });
  });

  it("changes the end time when the bottom edge is dragged", () => {
    moveEvent.mockResolvedValue({ ok: true });
    const { container } = renderGrid();
    const edge = eventButton("Toán, 08:00 – 09:30").querySelector(
      '[title="Kéo để đổi giờ kết thúc"]',
    )!;

    drag(edge, [dayX(WEEK), 570], [dayX("2026-12-03"), 601]);
    release([dayX("2026-12-03"), 601]);

    expect(moveEvent).toHaveBeenCalledWith(math.id, {
      date: WEEK,
      startMinutes: 480,
      endMinutes: 600,
    });
    expect(eventButton("Toán, 08:00 – 10:00")).toBeInTheDocument();
    expect(container).toHaveTextContent("Đã đổi “Toán” thành 08:00 – 10:00.");
  });

  it("still opens the edit form on a click, but not after a drag", () => {
    renderGrid();
    const button = eventButton("Toán, 08:00 – 09:30");

    // A press that moves 2 px is a click.
    fireEvent.pointerDown(button, pointer(100, 500));
    fireEvent.pointerMove(window, pointer(102, 500));
    fireEvent.pointerUp(window, pointer(102, 500));
    fireEvent.click(button);
    expect(screen.getByRole("heading", { name: "Sửa lịch" })).toBeInTheDocument();
    expect(moveEvent).not.toHaveBeenCalled();
  });

  it("does not open the edit form for the click that ends a drag", () => {
    moveEvent.mockResolvedValue({ ok: true });
    renderGrid();
    const button = eventButton("Toán, 08:00 – 09:30");

    drag(button, [100, 500], [100, 560]);
    release([100, 560]);
    fireEvent.click(button);

    expect(screen.queryByRole("heading", { name: "Sửa lịch" })).not.toBeInTheDocument();
  });

  it("cancels on Esc and when dropped outside the grid", () => {
    renderGrid();

    drag(eventButton("Toán, 08:00 – 09:30"), [100, 500], [300, 600]);
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(screen.queryByTestId("drag-preview")).not.toBeInTheDocument();
    release([300, 600]);

    drag(eventButton("Toán, 08:00 – 09:30"), [100, 500], [OUTSIDE_X, 600]);
    expect(screen.queryByTestId("drag-preview")).not.toBeInTheDocument();
    release([OUTSIDE_X, 600]);

    expect(moveEvent).not.toHaveBeenCalled();
    expect(eventButton("Toán, 08:00 – 09:30")).toBeInTheDocument();
  });

  it("changes nothing when dropped where it started", () => {
    renderGrid();
    drag(eventButton("Toán, 08:00 – 09:30"), [100, 500], [100, 505]);
    release([100, 505]);
    expect(moveEvent).not.toHaveBeenCalled();
  });

  it("moves a repeating event in time only, for every occurrence", () => {
    moveEvent.mockResolvedValue({ ok: true });
    renderGrid();
    const [monday] = screen.getAllByRole("button", { name: /^Sửa lịch: Yoga, 18:00 – 19:00/ });

    drag(monday, [dayX(WEEK), 1100], [dayX("2026-12-04"), 1040]);
    expect(screen.getByTestId("drag-preview")).toHaveTextContent("17:00 – 18:00");
    expect(screen.getByTestId("drag-preview")).toHaveTextContent("Lịch lặp lại: chỉ đổi giờ");
    // The preview stays on the event's own day.
    expect(
      document.querySelector(`[data-drop-day="${WEEK}"] [data-testid="drag-preview"]`),
    ).not.toBeNull();
    release([dayX("2026-12-04"), 1040]);

    expect(moveEvent).toHaveBeenCalledWith(yoga.id, {
      date: WEEK,
      startMinutes: 1020,
      endMinutes: 1080,
    });
    expect(screen.getAllByRole("button", { name: /^Sửa lịch: Yoga, 17:00 – 18:00/ })).toHaveLength(
      2,
    );
    expect(
      screen.getByText("Đã đổi giờ “Yoga” (mọi buổi) thành 17:00 – 18:00."),
    ).toBeInTheDocument();
  });

  it("puts the event back and shows the error when saving fails", async () => {
    moveEvent.mockResolvedValue({
      ok: false,
      message: "Không lưu được thay đổi. Vui lòng thử lại.",
    });
    renderGrid();

    drag(eventButton("Toán, 08:00 – 09:30"), [100, 500], [100, 560]);
    release([100, 560]);

    expect(
      await screen.findByText("Không lưu được thay đổi. Vui lòng thử lại."),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Sửa lịch: Toán, 08:00 – 09:30" }),
    ).toBeInTheDocument();
  });

  it("does not let events that run past midnight be dragged", () => {
    renderGrid();
    const [evening] = screen.getAllByRole("button", { name: /^Sửa lịch: Trực đêm/ });

    expect(evening.querySelector('[title="Kéo để đổi giờ kết thúc"]')).toBeNull();
    drag(evening, [dayX("2026-12-01"), 1380], [dayX("2026-12-01"), 1200]);
    release([dayX("2026-12-01"), 1200]);
    expect(moveEvent).not.toHaveBeenCalled();
  });

  it("ignores the right mouse button", () => {
    renderGrid();
    fireEvent.pointerDown(eventButton("Toán, 08:00 – 09:30"), { ...pointer(100, 500), button: 2 });
    fireEvent.pointerMove(window, pointer(300, 600));
    fireEvent.pointerUp(window, pointer(300, 600));
    expect(moveEvent).not.toHaveBeenCalled();
  });
});
