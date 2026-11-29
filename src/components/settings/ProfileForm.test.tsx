import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileForm } from "./ProfileForm";

// The real Server Action talks to Supabase; tests decide what it returns.
const { updateProfile } = vi.hoisted(() => ({ updateProfile: vi.fn() }));
vi.mock("@/app/(app)/settings/actions", () => ({ updateProfile }));

// The signal that makes the Chrome extension sync right away.
const signal = vi.hoisted(() => ({ notifyExtension: vi.fn() }));
vi.mock("@/lib/focus/extensionSignal", () => signal);

const profile = { email: "vy@example.com", displayName: "Vy", timezone: "Asia/Ho_Chi_Minh" };
const timezones = {
  popular: [
    { value: "Asia/Ho_Chi_Minh", label: "(GMT+07:00) Asia/Ho_Chi_Minh" },
    { value: "Asia/Tokyo", label: "(GMT+09:00) Asia/Tokyo" },
  ],
  others: [{ value: "Europe/Berlin", label: "(GMT+01:00) Europe/Berlin" }],
};

function renderForm() {
  return render(<ProfileForm profile={profile} timezones={timezones} />);
}

beforeEach(() => {
  updateProfile.mockReset();
  signal.notifyExtension.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("ProfileForm", () => {
  it("shows the current email, name and timezone", () => {
    renderForm();
    expect(screen.getByText("vy@example.com")).toBeInTheDocument();
    expect(screen.getByLabelText("Tên hiển thị")).toHaveValue("Vy");
    expect(screen.getByLabelText("Múi giờ")).toHaveValue("Asia/Ho_Chi_Minh");
  });

  it("saves the new name and timezone, then tells the extension", async () => {
    updateProfile.mockResolvedValue({
      status: "success",
      values: { displayName: "Vy Chu", timezone: "Asia/Tokyo" },
    });
    const user = userEvent.setup();
    renderForm();

    await user.clear(screen.getByLabelText("Tên hiển thị"));
    await user.type(screen.getByLabelText("Tên hiển thị"), "Vy Chu");
    await user.selectOptions(screen.getByLabelText("Múi giờ"), "Asia/Tokyo");
    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await vi.waitFor(() => expect(updateProfile).toHaveBeenCalled());
    const formData = updateProfile.mock.calls[0][1] as FormData;
    expect(formData.get("displayName")).toBe("Vy Chu");
    expect(formData.get("timezone")).toBe("Asia/Tokyo");

    expect(await screen.findByText("Đã lưu thay đổi.")).toBeInTheDocument();
    expect(signal.notifyExtension).toHaveBeenCalledOnce();
    // Still showing what was saved after the form reset.
    expect(screen.getByLabelText("Tên hiển thị")).toHaveValue("Vy Chu");
    expect(screen.getByLabelText("Múi giờ")).toHaveValue("Asia/Tokyo");
  });

  it("shows field errors and keeps what the user typed", async () => {
    updateProfile.mockResolvedValue({
      status: "error",
      fieldErrors: { displayName: "Vui lòng nhập tên hiển thị." },
      values: { displayName: "", timezone: "Asia/Ho_Chi_Minh" },
    });
    const user = userEvent.setup();
    renderForm();

    await user.clear(screen.getByLabelText("Tên hiển thị"));
    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(await screen.findByText("Vui lòng nhập tên hiển thị.")).toBeInTheDocument();
    expect(screen.getByLabelText("Tên hiển thị")).toHaveValue("");
    expect(signal.notifyExtension).not.toHaveBeenCalled();
  });

  it("shows a save error from the server", async () => {
    updateProfile.mockResolvedValue({
      status: "error",
      message: "Không lưu được thay đổi. Vui lòng thử lại.",
    });
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Không lưu được thay đổi.");
  });

  it("picks the device timezone on request", async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Europe/Berlin",
    } as Intl.ResolvedDateTimeFormatOptions);
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Dùng múi giờ của máy này" }));

    expect(screen.getByLabelText("Múi giờ")).toHaveValue("Europe/Berlin");
    expect(screen.getByText(/Đã chọn múi giờ của máy này: Europe\/Berlin/)).toBeInTheDocument();
  });
});
