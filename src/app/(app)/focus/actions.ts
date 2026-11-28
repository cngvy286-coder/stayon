"use server";

import { refresh } from "next/cache";

import { getUserTimezone } from "@/lib/data/events";
import { createClient } from "@/lib/supabase/server";
import { firstFieldErrors, type FieldErrors } from "@/lib/validation/auth";
import { blockRuleFormSchema, blockRuleIdSchema } from "@/lib/validation/blockRule";

export type BlockRuleFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** What the user typed, so the form keeps it after an error. */
  values?: Record<string, string>;
};

export type BlockRuleActionResult = { ok: true } | { ok: false; message: string };

const NOT_FOUND = "Không tìm thấy luật này. Có thể luật đã bị xóa.";
const DUPLICATE = "Luật này đã có rồi.";
/** Postgres unique_violation (block_rules_unique_rule). */
const UNIQUE_VIOLATION = "23505";

function readRuleForm(formData: FormData) {
  const values: Record<string, string> = {
    domain: String(formData.get("domain") ?? ""),
    // One checkbox per weekday, all named "days".
    days: formData.getAll("days").map(String).join(","),
    startTime: String(formData.get("startTime") ?? ""),
    endTime: String(formData.get("endTime") ?? ""),
  };

  const parsed = blockRuleFormSchema.safeParse(values);
  if (!parsed.success) {
    const state: BlockRuleFormState = {
      status: "error",
      fieldErrors: firstFieldErrors(parsed.error),
      values,
    };
    return { ok: false as const, state };
  }

  const { domain, days, startTime, endTime } = parsed.data;
  return {
    ok: true as const,
    values,
    row: { domain, days_of_week: days, start_time: startTime, end_time: endTime },
  };
}

export async function createBlockRule(
  _prev: BlockRuleFormState,
  formData: FormData,
): Promise<BlockRuleFormState> {
  const form = readRuleForm(formData);
  if (!form.ok) return form.state;

  // Verifies the user is signed in.
  await getUserTimezone();

  const supabase = await createClient();
  // user_id and enabled (true) come from database defaults.
  const { error } = await supabase.from("block_rules").insert(form.row);

  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return { status: "error", message: DUPLICATE, values: form.values };
    }
    console.error("createBlockRule failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được luật. Vui lòng thử lại.",
      values: form.values,
    };
  }

  refresh();
  return { status: "success" };
}

/** Bound with the rule id on the client: updateBlockRule.bind(null, id). */
export async function updateBlockRule(
  id: string,
  _prev: BlockRuleFormState,
  formData: FormData,
): Promise<BlockRuleFormState> {
  if (!blockRuleIdSchema.safeParse(id).success) {
    return { status: "error", message: NOT_FOUND };
  }
  const form = readRuleForm(formData);
  if (!form.ok) return form.state;

  await getUserTimezone();

  const supabase = await createClient();
  // RLS only lets users update their own rows; anything else updates nothing.
  const { data, error } = await supabase
    .from("block_rules")
    .update(form.row)
    .eq("id", id)
    .select("id");

  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return { status: "error", message: DUPLICATE, values: form.values };
    }
    console.error("updateBlockRule failed:", error.code, error.message);
    return {
      status: "error",
      message: "Không lưu được thay đổi. Vui lòng thử lại.",
      values: form.values,
    };
  }
  if (!data || data.length === 0) {
    return { status: "error", message: NOT_FOUND, values: form.values };
  }

  refresh();
  return { status: "success" };
}

export async function setBlockRuleEnabled(
  id: string,
  enabled: boolean,
): Promise<BlockRuleActionResult> {
  if (!blockRuleIdSchema.safeParse(id).success || typeof enabled !== "boolean") {
    return { ok: false, message: NOT_FOUND };
  }

  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("block_rules")
    .update({ enabled })
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("setBlockRuleEnabled failed:", error.code, error.message);
    return { ok: false, message: "Không đổi được trạng thái. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}

export async function deleteBlockRule(id: string): Promise<BlockRuleActionResult> {
  if (!blockRuleIdSchema.safeParse(id).success) {
    return { ok: false, message: NOT_FOUND };
  }

  await getUserTimezone();

  const supabase = await createClient();
  const { data, error } = await supabase.from("block_rules").delete().eq("id", id).select("id");

  if (error) {
    console.error("deleteBlockRule failed:", error.code, error.message);
    return { ok: false, message: "Không xóa được luật. Vui lòng thử lại." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: NOT_FOUND };
  }

  refresh();
  return { ok: true };
}
