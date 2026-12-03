"use client";

import { useActionState } from "react";

import { changePassword, type PasswordFormState } from "@/app/(app)/settings/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

const initialState: PasswordFormState = { status: "idle" };

/** "Đổi mật khẩu": current password + new password twice. */
export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, initialState);
  const errors = state.fieldErrors;

  return (
    // `action=` lets React clear the fields after each submit: passwords are never kept.
    <form
      action={formAction}
      noValidate
      className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>

      {state.status === "success" && <Alert tone="success">Đã đổi mật khẩu.</Alert>}
      {state.message && <Alert tone="error">{state.message}</Alert>}

      <FormField
        name="currentPassword"
        label="Mật khẩu hiện tại"
        type="password"
        autoComplete="current-password"
        error={errors?.currentPassword}
        required
      />
      <FormField
        name="password"
        label="Mật khẩu mới"
        type="password"
        autoComplete="new-password"
        hint="Ít nhất 8 ký tự, có cả chữ và số."
        error={errors?.password}
        required
      />
      <FormField
        name="confirmPassword"
        label="Nhập lại mật khẩu mới"
        type="password"
        autoComplete="new-password"
        error={errors?.confirmPassword}
        required
      />

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </Button>
    </form>
  );
}
