import { readPushEnv } from "@/lib/push/env";
import type { createClient } from "@/lib/supabase/server";

import { requireUser } from "./events";

/**
 * Cài đặt → Kiểm tra hệ thống (Task 15.1). Server only.
 *
 * Database checks run as the signed-in user with `limit(0)`: they only ask whether a table /
 * column / function exists and never read anyone's rows. Env checks only report which variable
 * NAMES are missing; values never leave the server.
 */

/** ok = ready · missing = needs fixing · unknown = could not tell · manual = check by hand. */
export type CheckStatus = "ok" | "missing" | "unknown" | "manual";

export type CheckItem = {
  id: string;
  label: string;
  status: CheckStatus;
  /** What to do when the item is not ok (Vietnamese, shown to the user). */
  fix?: string;
  /** Step-by-step guide on GitHub. */
  guide?: { label: string; href: string };
};

export type CheckGroup = { title: string; items: CheckItem[] };

export type SystemCheck = {
  groups: CheckGroup[];
  /** Items with status "missing" or "unknown". */
  problems: number;
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const DOCS = "https://github.com/cngvy286-coder/stayon/blob/main/docs";
const MIGRATIONS_GUIDE = {
  label: "Hướng dẫn ra mắt",
  href: `${DOCS}/launch.md#1-chạy-đủ-migration`,
};

type Probe = { table: string; columns: string } | { rpc: string; args: Record<string, unknown> };

/** One line per migration, in the order they must be run. */
const DATABASE_CHECKS: { id: string; label: string; migration: string; probes: Probe[] }[] = [
  {
    id: "profiles",
    label: "Hồ sơ người dùng",
    migration: "20261127150000_create_profiles.sql",
    probes: [{ table: "profiles", columns: "id, timezone" }],
  },
  {
    id: "events",
    label: "Thời khóa biểu",
    migration: "20261128090000_create_events.sql",
    probes: [{ table: "events", columns: "id, start_at, end_at" }],
  },
  {
    id: "event-repeat",
    label: "Lịch lặp lại hàng tuần",
    migration: "20261128120000_add_event_recurrence.sql",
    probes: [{ table: "events", columns: "repeat_days, repeat_until" }],
  },
  {
    id: "tasks",
    label: "Công việc",
    migration: "20261128150000_create_tasks.sql",
    probes: [{ table: "tasks", columns: "id, status" }],
  },
  {
    id: "reminders",
    label: "Nhắc nhở",
    migration: "20261128180000_add_reminders.sql",
    probes: [
      { table: "events", columns: "remind_before_minutes" },
      { table: "tasks", columns: "remind_before_minutes" },
    ],
  },
  {
    id: "block-rules",
    label: "Chặn web (chế độ tập trung)",
    migration: "20261128210000_create_block_rules.sql",
    probes: [{ table: "block_rules", columns: "id" }],
  },
  {
    id: "push",
    label: "Thông báo đẩy",
    migration: "20261203150000_create_push.sql",
    probes: [{ table: "push_subscriptions", columns: "id" }],
  },
  {
    id: "focus-sessions",
    label: "Thời gian tập trung (Thống kê)",
    migration: "20261204130000_create_focus_sessions.sql",
    probes: [{ table: "focus_sessions", columns: "id" }],
  },
  {
    id: "task-steps",
    label: "Việc con (checklist)",
    migration: "20261204150000_create_task_steps.sql",
    probes: [{ table: "task_steps", columns: "id" }],
  },
  {
    id: "task-repeat",
    label: "Công việc lặp lại",
    migration: "20261204170000_add_task_repeat.sql",
    probes: [{ table: "tasks", columns: "repeat, series_id" }],
  },
  {
    id: "calendar-feed",
    label: "Link đồng bộ lịch",
    migration: "20261205120000_create_calendar_feeds.sql",
    probes: [
      { table: "calendar_feeds", columns: "created_at" },
      // A malformed token returns null without reading anything.
      { rpc: "calendar_feed", args: { p_token: "" } },
    ],
  },
  {
    id: "custom-reminders",
    label: "Nhắc nhở riêng",
    migration: "20261209090000_create_reminders.sql",
    probes: [{ table: "reminders", columns: "id, title, note, remind_at, repeat" }],
  },
];

/** PostgREST / Postgres codes for "no such table / column / function". */
const MISSING_CODES = new Set(["PGRST205", "PGRST204", "PGRST202", "42P01", "42703", "42883"]);

type ProbeResult = "ok" | "missing" | "unknown";

function classify(error: { code?: string; message?: string } | null): ProbeResult {
  if (!error) return "ok";
  if (error.code && MISSING_CODES.has(error.code)) return "missing";
  if (/does not exist|could not find/i.test(error.message ?? "")) return "missing";
  return "unknown";
}

async function runProbe(supabase: SupabaseClient, probe: Probe): Promise<ProbeResult> {
  try {
    const { error } =
      "rpc" in probe
        ? await supabase.rpc(probe.rpc as never, probe.args as never)
        : await supabase.from(probe.table).select(probe.columns).limit(0);
    return classify(error);
  } catch {
    return "unknown";
  }
}

async function checkDatabase(supabase: SupabaseClient): Promise<CheckItem[]> {
  return Promise.all(
    DATABASE_CHECKS.map(async (check): Promise<CheckItem> => {
      const results = await Promise.all(check.probes.map((probe) => runProbe(supabase, probe)));
      const status: CheckStatus = results.includes("missing")
        ? "missing"
        : results.includes("unknown")
          ? "unknown"
          : "ok";
      const base = { id: check.id, label: check.label, status };
      if (status === "ok") return base;
      return {
        ...base,
        fix:
          status === "missing"
            ? `Chưa chạy migration: mở Supabase → SQL Editor, dán nội dung file supabase/migrations/${check.migration} rồi bấm Run.`
            : "Không kiểm tra được lúc này (lỗi mạng hoặc quyền). Tải lại trang để thử lại.",
        guide: MIGRATIONS_GUIDE,
      };
    }),
  );
}

/** Push needs 4 env vars on the server (Vercel / .env.local). Only the names are reported. */
function checkPushEnv(env: Record<string, string | undefined>): CheckItem {
  const result = readPushEnv(env, "https://stayon-vert.vercel.app");
  const base = { id: "push-env", label: "Biến môi trường cho thông báo đẩy" };
  if (result.ok) return { ...base, status: "ok" };
  return {
    ...base,
    status: "missing",
    fix: `Thiếu biến: ${result.missing.join(", ")}. Web thật: thêm trên Vercel (Settings → Environment Variables) rồi Redeploy. Chạy trên máy (localhost): thêm vào .env.local rồi chạy lại npm run dev.`,
    guide: { label: "Hướng dẫn thông báo đẩy", href: `${DOCS}/push.md#4-thêm-biến-môi-trường` },
  };
}

/** Things only the owner can check in the Supabase / Google dashboards. */
const MANUAL_ITEMS: CheckItem[] = [
  {
    id: "smtp",
    label: "Gửi email qua Gmail SMTP",
    status: "manual",
    fix: "Supabase → Authentication → Emails → SMTP Settings đã bật và gửi thử được email quên mật khẩu.",
    guide: { label: "Hướng dẫn email", href: `${DOCS}/email.md` },
  },
  {
    id: "cron",
    label: "Lịch gửi thông báo đẩy mỗi phút (Vault + cron)",
    status: "manual",
    fix: "Chạy câu SQL kiểm tra trong hướng dẫn: các dòng mới nhất phải có status_code 200.",
    guide: { label: "Hướng dẫn ra mắt", href: `${DOCS}/launch.md#3-thông-báo-đẩy` },
  },
  {
    id: "auth-urls",
    label: "URL đăng nhập trên Supabase",
    status: "manual",
    fix: "Supabase → Authentication → URL Configuration: Site URL là địa chỉ web thật, Redirect URLs có địa chỉ đó + /**.",
    guide: { label: "Hướng dẫn ra mắt", href: `${DOCS}/launch.md#4-url-đăng-nhập` },
  },
];

/** Run every check. `env` is passed in so tests can control it. */
export async function runSystemCheck(
  supabase: SupabaseClient,
  env: Record<string, string | undefined>,
): Promise<SystemCheck> {
  const groups: CheckGroup[] = [
    { title: "Database (migration)", items: await checkDatabase(supabase) },
    { title: "Thông báo đẩy", items: [checkPushEnv(env)] },
    { title: "Tự kiểm tay", items: MANUAL_ITEMS },
  ];
  const problems = groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "missing" || item.status === "unknown").length;
  return { groups, problems };
}

/** The checks for the signed-in user (redirects to /login otherwise). */
export async function getSystemCheck(): Promise<SystemCheck> {
  const { supabase } = await requireUser();
  return runSystemCheck(supabase, process.env);
}
