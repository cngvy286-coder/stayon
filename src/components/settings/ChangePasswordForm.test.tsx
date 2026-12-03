import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChangePasswordForm } from "./ChangePasswordForm";

// The real Server Action talks to Supabase; tests decide what it returns.
const { changePassword } = vi.hoisted(() => ({ changePassword: vi.fn() }));
vi.mock("@/app/(app)/settings/actions", () => ({ changePassword }));

async function fillAndSubmit() {
  const user = userEvent.setup();
  render(<ChangePasswordForm />);
  await user.type(screen.getByLabelText("Mật khẩu hiện tại"), "matkhaucu1");
  await user.type(screen.getByLabelText("Mật khẩu mới"), "matkhaumoi2");
  await user.type(screen.getByLabelText("Nhập lại mật khẩu mới"), "matkhaumoi2");
  await user.click(screen.getByRole("button", { name: "Đổi mật khẩu" }));
}

beforeEach(() => {
  changePassword.mockReset();
});

describe("ChangePasswordForm", () => {
  it("has password fields the browser can fill in correctly", () => {
    render(<ChangePasswordForm />);
    expect(screen.getByLabelText("Mật khẩu hiện tại")).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
    expect(screen.getByLabelText("Mật khẩu mới")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Nhập lại mật khẩu mới")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  it("sends the three passwords, confirms and clears the fields", async () => {
    changePassword.mockResolvedValue({ status: "success" });
    await fillAndSubmit();

    expect(await screen.findByText("Đã đổi mật khẩu.")).toBeInTheDocument();
    const formData = changePassword.mock.calls[0][1] as FormData;
    expect(formData.get("currentPassword")).toBe("matkhaucu1");
    expect(formData.get("password")).toBe("matkhaumoi2");
    expect(formData.get("confirmPassword")).toBe("matkhaumoi2");
    expect(screen.getByLabelText("Mật khẩu hiện tại")).toHaveValue("");
    expect(screen.getByLabelText("Mật khẩu mới")).toHaveValue("");
  });

  it("shows an error under the field", async () => {
    changePassword.mockResolvedValue({
      status: "error",
      fieldErrors: { currentPassword: "Mật khẩu hiện tại không đúng." },
    });
    await fillAndSubmit();

    expect(await screen.findByText("Mật khẩu hiện tại không đúng.")).toBeInTheDocument();
    expect(screen.queryByText("Đã đổi mật khẩu.")).not.toBeInTheDocument();
  });

  it("shows a general error message", async () => {
    changePassword.mockResolvedValue({
      status: "error",
      message: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
    });
    await fillAndSubmit();

    expect(
      await screen.findByText("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút."),
    ).toBeInTheDocument();
  });
});
