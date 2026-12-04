import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TaskStep } from "@/types/task";

import { TaskSteps } from "./TaskSteps";

const { addTaskStep, toggleTaskStep, deleteTaskStep } = vi.hoisted(() => ({
  addTaskStep: vi.fn(),
  toggleTaskStep: vi.fn(),
  deleteTaskStep: vi.fn(),
}));
vi.mock("@/app/(app)/tasks/actions", () => ({ addTaskStep, toggleTaskStep, deleteTaskStep }));

const TASK_ID = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";
const step = (n: number, done = false): TaskStep => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  title: `Bước ${n}`,
  done,
  position: n,
});

beforeEach(() => {
  for (const fn of [addTaskStep, toggleTaskStep, deleteTaskStep]) {
    fn.mockReset().mockResolvedValue({ ok: true });
  }
});

const toggle = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

describe("TaskSteps", () => {
  it("shows the count and progress, and opens the list", async () => {
    const user = userEvent.setup();
    render(
      <TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={[step(1, true), step(2), step(3)]} />,
    );

    expect(toggle("1/3 bước")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("progressbar", { name: "Tiến độ các bước: Báo cáo" })).toHaveAttribute(
      "aria-valuenow",
      "33",
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();

    await user.click(toggle("1/3 bước"));
    expect(screen.getByRole("checkbox", { name: "Xong bước: Bước 1" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Xong bước: Bước 2" })).not.toBeChecked();
  });

  it("adds a step with Enter and keeps the box ready for the next one", async () => {
    const user = userEvent.setup();
    render(<TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={[]} />);

    await user.click(toggle("Các bước"));
    const input = screen.getByRole("textbox", { name: "Thêm bước cho: Báo cáo" });
    await user.type(input, "  Viết dàn ý  {Enter}");

    expect(addTaskStep).toHaveBeenCalledWith(TASK_ID, "Viết dàn ý");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  });

  it("does not save an empty step", async () => {
    const user = userEvent.setup();
    render(<TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={[]} />);
    await user.click(toggle("Các bước"));
    await user.type(screen.getByRole("textbox"), "   {Enter}");

    expect(addTaskStep).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Vui lòng nhập nội dung bước.");
  });

  it("ticks and deletes a step", async () => {
    const user = userEvent.setup();
    render(<TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={[step(1), step(2)]} />);
    await user.click(toggle("0/2 bước"));

    await user.click(screen.getByRole("checkbox", { name: "Xong bước: Bước 1" }));
    expect(toggleTaskStep).toHaveBeenCalledWith(step(1).id, true);

    await user.click(screen.getByRole("button", { name: "Xóa bước: Bước 2" }));
    expect(deleteTaskStep).toHaveBeenCalledWith(step(2).id);
  });

  it("shows the change at once and goes back with an error when saving fails", async () => {
    const user = userEvent.setup();
    let finish: (value: { ok: false; message: string }) => void = () => {};
    toggleTaskStep.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={[step(1)]} />);
    await user.click(toggle("0/1 bước"));

    await user.click(screen.getByRole("checkbox", { name: "Xong bước: Bước 1" }));
    expect(screen.getByRole("checkbox", { name: "Xong bước: Bước 1" })).toBeChecked();
    expect(toggle("1/1 bước")).toBeInTheDocument();

    await act(async () => finish({ ok: false, message: "Không lưu được bước. Vui lòng thử lại." }));
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: "Xong bước: Bước 1" })).not.toBeChecked(),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Không lưu được bước.");
  });

  it("stops offering to add at 20 steps", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 20 }, (_, i) => ({
      ...step(1),
      id: `s${i}`,
      position: i + 1,
    }));
    render(<TaskSteps taskId={TASK_ID} taskTitle="Báo cáo" steps={many} />);
    await user.click(toggle("0/20 bước"));

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText(/Đã đủ 20 bước/)).toBeInTheDocument();
  });
});
