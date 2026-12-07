import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Task } from "@/types/task";

import { TaskBoard } from "./TaskBoard";

// The real Server Actions talk to Supabase; tests decide what they return.
const { setTaskStatus, updateTask, deleteTask } = vi.hoisted(() => ({
  setTaskStatus: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}));
vi.mock("@/app/(app)/tasks/actions", () => ({ setTaskStatus, updateTask, deleteTask }));

// "▶ Tập trung" navigates with the App Router.
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const VN = "Asia/Ho_Chi_Minh";
const NOW = "2026-11-28T03:00:00.000Z"; // 10:00 in Vietnam

const report: Task = {
  id: "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60",
  title: "Nộp báo cáo",
  note: null,
  due_at: "2026-11-29T10:00:00.000Z", // tomorrow 17:00 in Vietnam
  status: "todo",
  priority: "high",
  completed_at: null,
  created_at: "2026-11-27T03:00:00.000Z",
  remind_before_minutes: null,
  repeat: null,
};
const reading: Task = {
  ...report,
  id: "2c1d4f6a-9b8e-4a3d-8c2b-7e6f5a4b3c2d",
  title: "Đọc sách",
  due_at: null,
  priority: "low",
};

/** A promise the test resolves by hand, to look at the UI while a save is in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

const column = (name: string) => screen.getByRole("region", { name: new RegExp(`^${name}`) });

function renderBoard(tasks: Task[] = [report, reading]) {
  render(<TaskBoard tasks={tasks} nowIso={NOW} timeZone={VN} />);
  return userEvent.setup();
}

beforeEach(() => {
  setTaskStatus.mockReset();
  updateTask.mockReset();
  deleteTask.mockReset();
});

describe("TaskBoard status changes", () => {
  it("moves a task to Xong as soon as its checkbox is ticked", async () => {
    const save = deferred<{ ok: true }>();
    setTaskStatus.mockReturnValue(save.promise);
    const user = renderBoard();

    expect(within(column("Cần làm")).getByText("Nộp báo cáo")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Hoàn thành: Nộp báo cáo" }));

    // Still saving, but already shown as done.
    expect(within(column("Xong")).getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(within(column("Cần làm")).queryByText("Nộp báo cáo")).not.toBeInTheDocument();
    expect(setTaskStatus).toHaveBeenCalledWith(report.id, "done");

    save.resolve({ ok: true });
  });

  it("moves a task back and shows the error when saving fails", async () => {
    setTaskStatus.mockResolvedValue({ ok: false, message: "Không đổi được trạng thái." });
    const user = renderBoard();

    await user.click(screen.getByRole("checkbox", { name: "Hoàn thành: Nộp báo cáo" }));

    expect(await screen.findByText("Không đổi được trạng thái.")).toBeInTheDocument();
    // The optimistic move is undone once the failed save finishes.
    expect(await within(column("Cần làm")).findByText("Nộp báo cáo")).toBeInTheDocument();
  });

  it("changes status with the select", async () => {
    const save = deferred<{ ok: true }>();
    setTaskStatus.mockReturnValue(save.promise);
    const user = renderBoard();

    await user.selectOptions(screen.getByLabelText("Trạng thái: Đọc sách"), "doing");

    expect(within(column("Đang làm")).getByText("Đọc sách")).toBeInTheDocument();
    expect(setTaskStatus).toHaveBeenCalledWith(reading.id, "doing");

    // Always let the save finish: React entangles pending transitions across tests.
    save.resolve({ ok: true });
  });

  it("unticks a done task back to Cần làm", async () => {
    const save = deferred<{ ok: true }>();
    setTaskStatus.mockReturnValue(save.promise);
    const done = { ...report, status: "done" as const, completed_at: NOW };
    const user = renderBoard([done]);

    const checkbox = screen.getByRole("checkbox", { name: "Hoàn thành: Nộp báo cáo" });
    expect(checkbox).toBeChecked();
    await user.click(checkbox);

    expect(within(column("Cần làm")).getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(setTaskStatus).toHaveBeenCalledWith(report.id, "todo");

    save.resolve({ ok: true });
  });
});

describe("TaskBoard reminders", () => {
  it("shows a bell for a task with a reminder and pre-fills it when editing", async () => {
    const user = renderBoard([{ ...report, remind_before_minutes: 60 }]);

    expect(screen.getByText("Nhắc trước 1 giờ")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sửa việc: Nộp báo cáo" }));
    expect(screen.getByLabelText("Nhắc trước")).toHaveValue("60");
  });
});

describe("TaskBoard repeating tasks", () => {
  it("labels a repeating task and pre-fills the repeat when editing", async () => {
    const user = renderBoard([{ ...report, repeat: "daily" }, reading]);

    expect(screen.getAllByText("Hằng ngày")).toHaveLength(1);
    expect(screen.getByText("Lặp lại", { selector: ".sr-only" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sửa việc: Nộp báo cáo" }));
    expect(screen.getByLabelText("Lặp lại")).toHaveValue("daily");
  });
});

describe("TaskBoard edit and delete", () => {
  it("opens the edit form pre-filled in the user's timezone and saves by id", async () => {
    updateTask.mockResolvedValue({ status: "success" });
    const user = renderBoard();

    await user.click(screen.getByRole("button", { name: "Sửa việc: Nộp báo cáo" }));

    expect(screen.getByRole("heading", { name: "Sửa việc" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tên việc")).toHaveValue("Nộp báo cáo");
    expect(screen.getByLabelText("Ngày")).toHaveValue("2026-11-29");
    expect(screen.getByLabelText("Giờ")).toHaveValue("17:00");
    expect(screen.getByRole("radio", { name: "Cao" })).toBeChecked();
    expect(screen.getByLabelText("Nhắc trước")).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await vi.waitFor(() => expect(screen.queryByLabelText("Tên việc")).not.toBeInTheDocument(), {
      timeout: 3000,
    });
    expect(updateTask.mock.calls[0][0]).toBe(report.id);
  });

  it("asks before deleting and only deletes after 'Xóa'", async () => {
    deleteTask.mockResolvedValue({ ok: true });
    const user = renderBoard();

    await user.click(screen.getByRole("button", { name: "Sửa việc: Nộp báo cáo" }));
    await user.click(screen.getByRole("button", { name: "Xóa việc" }));
    expect(screen.getByText("Xóa việc này? Không thể hoàn tác.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Không" }));
    expect(deleteTask).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Xóa việc" }));
    await user.click(screen.getByRole("button", { name: "Xóa" }));
    expect(deleteTask).toHaveBeenCalledWith(report.id);
    await vi.waitFor(
      () => expect(screen.queryByRole("heading", { name: "Sửa việc" })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
  });
});

describe("TaskBoard focus button", () => {
  it("offers ▶ Tập trung on open tasks only, and opens the focus screen", async () => {
    const user = userEvent.setup();
    const done: Task = { ...reading, status: "done", completed_at: NOW };
    render(<TaskBoard tasks={[report, done]} nowIso={NOW} timeZone={VN} hasEnabledRules />);

    expect(screen.queryByRole("button", { name: "Tập trung: Đọc sách" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tập trung: Nộp báo cáo" }));
    expect(router.push).toHaveBeenCalledWith(`/tasks/${report.id}/focus`);
  });
});

describe("TaskBoard search and filters", () => {
  const groceries: Task = {
    ...reading,
    id: "5e4d3c2b-1a09-4f8e-9d7c-6b5a4f3e2d1c",
    title: "Đi chợ mua rau",
    priority: "medium",
    status: "doing",
  };

  it("narrows the columns as you type, without accents, and counts the matches", async () => {
    const user = renderBoard([report, reading, groceries]);
    await user.type(screen.getByRole("searchbox", { name: "Tìm việc" }), "di cho");

    expect(screen.getByText("Đang hiện 1 / 3 việc")).toBeInTheDocument();
    expect(within(column("Đang làm")).getByText("Đi chợ mua rau")).toBeInTheDocument();
    expect(within(column("Cần làm")).getByText("Không có việc khớp.")).toBeInTheDocument();
    expect(screen.queryByText("Nộp báo cáo")).not.toBeInTheDocument();
    expect(within(column("Cần làm")).getByText("0")).toBeInTheDocument();
  });

  it("filters by priority and deadline", async () => {
    const user = renderBoard([report, reading, groceries]);
    await user.selectOptions(screen.getByRole("combobox", { name: "Ưu tiên" }), "low");
    expect(screen.getByText("Đọc sách")).toBeInTheDocument();
    expect(screen.queryByText("Nộp báo cáo")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Ưu tiên" }), "");
    await user.selectOptions(screen.getByRole("combobox", { name: "Hạn chót" }), "week");
    expect(screen.getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(screen.queryByText("Đọc sách")).not.toBeInTheDocument();
    expect(screen.getByText("Đang hiện 1 / 3 việc")).toBeInTheDocument();
  });

  it("says when nothing matches and clears the filters", async () => {
    const user = renderBoard([report, reading]);
    await user.type(screen.getByRole("searchbox", { name: "Tìm việc" }), "không có");
    expect(screen.getByText("Không có việc nào khớp.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(screen.getByRole("searchbox", { name: "Tìm việc" })).toHaveValue("");
    expect(screen.getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(screen.getByText("Đọc sách")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xóa bộ lọc" })).not.toBeInTheDocument();
  });

  it("still changes status while filtering", async () => {
    const save = deferred<{ ok: true }>();
    setTaskStatus.mockReturnValue(save.promise);
    const user = renderBoard([report, reading]);
    await user.type(screen.getByRole("searchbox", { name: "Tìm việc" }), "bao cao");
    await user.click(screen.getByRole("checkbox", { name: "Hoàn thành: Nộp báo cáo" }));

    expect(within(column("Xong")).getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(setTaskStatus).toHaveBeenCalledWith(report.id, "done");
    save.resolve({ ok: true });
  });
});

describe("TaskBoard drag and drop (Task 10.4)", () => {
  // jsdom has no layout: pretend the three columns sit side by side at x = 100 / 500 / 900.
  const COLUMN_X = { "Cần làm": 100, "Đang làm": 500, Xong: 900 } as const;
  const OUTSIDE_X = 2000;

  beforeEach(() => {
    document.elementFromPoint = (x: number) => {
      const name = (Object.keys(COLUMN_X) as (keyof typeof COLUMN_X)[]).find(
        (key) => COLUMN_X[key] === x,
      );
      return name ? column(name) : document.body;
    };
  });

  const handle = (title: string) => screen.getByTitle(`Kéo để chuyển cột: ${title}`);
  const pointer = (clientX: number) => ({ clientX, clientY: 300, button: 0, pointerId: 1 });

  function dragTo(title: string, x: number) {
    fireEvent.pointerDown(handle(title), pointer(COLUMN_X["Cần làm"]));
    act(() => {
      fireEvent.pointerMove(window, pointer(x));
    });
  }

  it("moves a task dropped on another column and saves it", () => {
    setTaskStatus.mockResolvedValue({ ok: true });
    renderBoard();

    dragTo("Nộp báo cáo", COLUMN_X["Đang làm"]);
    // The target column lights up while a copy of the card follows the pointer.
    expect(column("Đang làm")).toHaveClass("ring-brand-400");
    act(() => {
      fireEvent.pointerUp(window, pointer(COLUMN_X["Đang làm"]));
    });

    expect(setTaskStatus).toHaveBeenCalledWith(report.id, "doing");
    expect(within(column("Đang làm")).getByText("Nộp báo cáo")).toBeInTheDocument();
    expect(within(column("Cần làm")).queryByText("Nộp báo cáo")).not.toBeInTheDocument();
    expect(screen.getByText("Đã chuyển “Nộp báo cáo” sang Đang làm.")).toBeInTheDocument();
  });

  it("changes nothing when dropped back on its own column", () => {
    renderBoard();
    dragTo("Nộp báo cáo", COLUMN_X["Đang làm"]);
    act(() => {
      fireEvent.pointerUp(window, pointer(COLUMN_X["Cần làm"]));
    });

    expect(setTaskStatus).not.toHaveBeenCalled();
    expect(within(column("Cần làm")).getByText("Nộp báo cáo")).toBeInTheDocument();
  });

  it("changes nothing when dropped outside the columns", () => {
    renderBoard();
    dragTo("Nộp báo cáo", OUTSIDE_X);
    act(() => {
      fireEvent.pointerUp(window, pointer(OUTSIDE_X));
    });

    expect(setTaskStatus).not.toHaveBeenCalled();
  });

  it("Esc cancels the drag", () => {
    renderBoard();
    dragTo("Nộp báo cáo", COLUMN_X.Xong);
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(column("Xong")).not.toHaveClass("ring-brand-400");

    // Letting go afterwards does nothing either.
    fireEvent.pointerUp(window, pointer(COLUMN_X.Xong));
    expect(setTaskStatus).not.toHaveBeenCalled();
    expect(within(column("Cần làm")).getByText("Nộp báo cáo")).toBeInTheDocument();
  });

  it("a cancelled pointer (the browser took the gesture) changes nothing", () => {
    renderBoard();
    dragTo("Nộp báo cáo", COLUMN_X.Xong);
    act(() => {
      fireEvent.pointerCancel(window, pointer(COLUMN_X.Xong));
    });
    fireEvent.pointerUp(window, pointer(COLUMN_X.Xong));

    expect(setTaskStatus).not.toHaveBeenCalled();
  });

  it("ignores the right mouse button", () => {
    renderBoard();
    fireEvent.pointerDown(handle("Nộp báo cáo"), { ...pointer(COLUMN_X["Cần làm"]), button: 2 });
    fireEvent.pointerUp(window, pointer(COLUMN_X.Xong));

    expect(setTaskStatus).not.toHaveBeenCalled();
  });

  it("shows the failure and puts the task back when saving fails", async () => {
    setTaskStatus.mockResolvedValue({ ok: false, message: "Không lưu được trạng thái." });
    renderBoard();
    dragTo("Nộp báo cáo", COLUMN_X.Xong);
    act(() => {
      fireEvent.pointerUp(window, pointer(COLUMN_X.Xong));
    });

    expect(await screen.findByText("Không lưu được trạng thái.")).toBeInTheDocument();
    expect(await within(column("Cần làm")).findByText("Nộp báo cáo")).toBeInTheDocument();
  });

  it("works while filtering", async () => {
    setTaskStatus.mockResolvedValue({ ok: true });
    const user = renderBoard();
    await user.type(screen.getByRole("searchbox", { name: "Tìm việc" }), "doc sach");

    dragTo("Đọc sách", COLUMN_X.Xong);
    act(() => {
      fireEvent.pointerUp(window, pointer(COLUMN_X.Xong));
    });

    expect(setTaskStatus).toHaveBeenCalledWith(reading.id, "done");
  });
});
