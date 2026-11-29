import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SKIP_NO_RULES_KEY, StartFocusButton } from "./StartFocusButton";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const ID = "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60";
const SESSION_URL = `/tasks/${ID}/focus`;
const QUESTION = "Bạn chưa có luật chặn web nào";

beforeEach(() => {
  router.push.mockReset();
  localStorage.clear();
});

describe("StartFocusButton", () => {
  it("opens the focus screen straight away when a rule is on", async () => {
    const user = userEvent.setup();
    render(<StartFocusButton taskId={ID} taskTitle="Học bài" hasEnabledRules />);

    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    expect(router.push).toHaveBeenCalledWith(SESSION_URL);
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
  });

  it("suggests adding a rule first, with a link to the Focus page", async () => {
    const user = userEvent.setup();
    render(<StartFocusButton taskId={ID} taskTitle="Học bài" hasEnabledRules={false} />);

    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    expect(screen.getByText(QUESTION)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm luật" })).toHaveAttribute("href", "/focus");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("can skip the reminder, and stop asking", async () => {
    const user = userEvent.setup();
    render(<StartFocusButton taskId={ID} taskTitle="Học bài" hasEnabledRules={false} />);

    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    await user.click(screen.getByRole("checkbox", { name: "Không nhắc lại" }));
    await user.click(screen.getByRole("button", { name: "Bỏ qua" }));
    expect(router.push).toHaveBeenCalledWith(SESSION_URL);
    expect(localStorage.getItem(SKIP_NO_RULES_KEY)).toBe("1");

    // Next time: no question.
    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    expect(router.push).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
  });

  it("asks again next time when 'Không nhắc lại' was not ticked", async () => {
    const user = userEvent.setup();
    render(<StartFocusButton taskId={ID} taskTitle="Học bài" hasEnabledRules={false} />);

    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    await user.click(screen.getByRole("button", { name: "Bỏ qua" }));
    await user.click(screen.getByRole("button", { name: "Tập trung: Học bài" }));
    expect(screen.getByText(QUESTION)).toBeInTheDocument();
  });
});
