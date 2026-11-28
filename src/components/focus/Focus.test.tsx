import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BlockRule } from "@/types/blockRule";

import { AddRuleButton } from "./AddRuleButton";
import { RuleList } from "./RuleList";

// The real Server Actions talk to Supabase; tests decide what they return.
const actions = vi.hoisted(() => ({
  createBlockRule: vi.fn(),
  updateBlockRule: vi.fn(),
  setBlockRuleEnabled: vi.fn(),
  deleteBlockRule: vi.fn(),
}));
vi.mock("@/app/(app)/focus/actions", () => actions);

// The signal that makes the Chrome extension sync right away.
const signal = vi.hoisted(() => ({ notifyExtension: vi.fn() }));
vi.mock("@/lib/focus/extensionSignal", () => signal);

const VN = "Asia/Ho_Chi_Minh";
/** Monday 23/11/2026, 09:00 in Vietnam. */
const NOW = "2026-11-23T02:00:00.000Z";

const rule = (overrides: Partial<BlockRule> = {}): BlockRule => ({
  id: "8b0f6d4e-3c2a-4f1b-9a7e-1d2c3b4a5f60",
  domain: "facebook.com",
  days_of_week: [1, 2, 3, 4, 5],
  start_time: "08:00:00",
  end_time: "11:30:00",
  enabled: true,
  created_at: "2026-11-20T00:00:00Z",
  updated_at: "2026-11-20T00:00:00Z",
  ...overrides,
});

/** A promise the test resolves by hand (React entangles pending transitions across tests). */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

beforeEach(() => {
  Object.values(actions).forEach((fn) => fn.mockReset());
  signal.notifyExtension.mockReset();
});

describe("RuleList", () => {
  it("shows the domain, weekdays, window and an 'Đang chặn' badge when active", () => {
    render(<RuleList rules={[rule()]} nowIso={NOW} timeZone={VN} />);

    expect(screen.getByRole("button", { name: "Sửa luật chặn facebook.com" })).toBeInTheDocument();
    expect(screen.getByText(/T2–T6 · 08:00 – 11:30/)).toBeInTheDocument();
    expect(screen.getByText("Đang chặn")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Bật luật chặn facebook.com" })).toBeChecked();
  });

  it("labels overnight windows and hides the badge outside the window", () => {
    render(
      <RuleList
        rules={[rule({ domain: "youtube.com", start_time: "22:00:00", end_time: "01:00:00" })]}
        nowIso={NOW}
        timeZone={VN}
      />,
    );

    expect(screen.getByText(/22:00 – 01:00 \(qua đêm\)/)).toBeInTheDocument();
    expect(screen.queryByText("Đang chặn")).not.toBeInTheDocument();
  });

  it("flips the switch immediately, saves it and tells the extension", async () => {
    const save = deferred<{ ok: true }>();
    actions.setBlockRuleEnabled.mockReturnValue(save.promise);
    const user = userEvent.setup();
    render(<RuleList rules={[rule()]} nowIso={NOW} timeZone={VN} />);

    await user.click(screen.getByRole("switch", { name: "Bật luật chặn facebook.com" }));

    expect(screen.getByRole("switch", { name: "Bật luật chặn facebook.com" })).not.toBeChecked();
    expect(screen.queryByText("Đang chặn")).not.toBeInTheDocument();
    expect(actions.setBlockRuleEnabled).toHaveBeenCalledWith(rule().id, false);
    expect(signal.notifyExtension).not.toHaveBeenCalled();
    save.resolve({ ok: true });
    await vi.waitFor(() => expect(signal.notifyExtension).toHaveBeenCalledOnce());
  });

  it("flips the switch back and shows the error when saving fails", async () => {
    actions.setBlockRuleEnabled.mockResolvedValue({
      ok: false,
      message: "Không đổi được trạng thái.",
    });
    const user = userEvent.setup();
    render(<RuleList rules={[rule()]} nowIso={NOW} timeZone={VN} />);

    await user.click(screen.getByRole("switch", { name: "Bật luật chặn facebook.com" }));

    expect(await screen.findByText("Không đổi được trạng thái.")).toBeInTheDocument();
    expect(await screen.findByRole("switch", { checked: true })).toBeInTheDocument();
    expect(signal.notifyExtension).not.toHaveBeenCalled();
  });

  it("edits a rule by id and deletes only after confirmation", async () => {
    actions.updateBlockRule.mockResolvedValue({ status: "success" });
    actions.deleteBlockRule.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(<RuleList rules={[rule()]} nowIso={NOW} timeZone={VN} />);

    await user.click(screen.getByRole("button", { name: "Sửa luật chặn facebook.com" }));
    expect(screen.getByLabelText("Trang web cần chặn")).toHaveValue("facebook.com");
    expect(screen.getByLabelText("Từ")).toHaveValue("08:00");
    expect(screen.getByRole("checkbox", { name: "Thứ Bảy" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Xóa luật" }));
    await user.click(screen.getByRole("button", { name: "Không" }));
    expect(actions.deleteBlockRule).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await vi.waitFor(() => expect(actions.updateBlockRule).toHaveBeenCalled(), { timeout: 3000 });
    expect(actions.updateBlockRule.mock.calls[0][0]).toBe(rule().id);
  });

  it("shows suggestions when there are no rules", () => {
    render(<RuleList rules={[]} nowIso={NOW} timeZone={VN} />);
    expect(screen.getByText("Chưa có luật chặn nào.")).toBeInTheDocument();
  });
});

describe("AddRuleButton", () => {
  it("starts with weekdays 08:00–11:30 and sends what the user chose", async () => {
    actions.createBlockRule.mockResolvedValue({ status: "success" });
    const user = userEvent.setup();
    render(<AddRuleButton />);

    await user.click(screen.getByRole("button", { name: "Thêm luật" }));
    expect(screen.getByRole("checkbox", { name: "Thứ Hai" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Chủ nhật" })).not.toBeChecked();

    await user.type(
      screen.getByLabelText("Trang web cần chặn"),
      "https://www.youtube.com/watch?v=1",
    );
    await user.click(screen.getByRole("button", { name: "Mỗi ngày" }));
    await user.click(screen.getByRole("button", { name: "Lưu luật" }));

    await vi.waitFor(() => expect(actions.createBlockRule).toHaveBeenCalled(), { timeout: 3000 });
    const formData = actions.createBlockRule.mock.calls[0][1] as FormData;
    expect(formData.get("domain")).toBe("https://www.youtube.com/watch?v=1");
    expect(formData.getAll("days")).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(formData.get("startTime")).toBe("08:00");
    expect(formData.get("endTime")).toBe("11:30");
    await vi.waitFor(() => expect(signal.notifyExtension).toHaveBeenCalledOnce());
  });

  it("shows a duplicate-rule error from the server", async () => {
    actions.createBlockRule.mockResolvedValue({
      status: "error",
      message: "Luật này đã có rồi.",
      values: { domain: "facebook.com", days: "1,2,3,4,5", startTime: "08:00", endTime: "11:30" },
    });
    const user = userEvent.setup();
    render(<AddRuleButton />);

    await user.click(screen.getByRole("button", { name: "Thêm luật" }));
    await user.type(screen.getByLabelText("Trang web cần chặn"), "facebook.com");
    await user.click(screen.getByRole("button", { name: "Lưu luật" }));

    expect(await screen.findByText("Luật này đã có rồi.")).toBeInTheDocument();
    expect(screen.getByLabelText("Trang web cần chặn")).toHaveValue("facebook.com");
    expect(signal.notifyExtension).not.toHaveBeenCalled();
  });
});
