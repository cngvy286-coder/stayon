import type { createClient } from "@/lib/supabase/server";
import { toDateKey } from "@/lib/utils/date";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

/**
 * What goes into "Tải dữ liệu của tôi" (Task 15.3), table by table.
 * Columns are listed one by one (never `*`), so secrets stay out of the file even if a table
 * gains new columns: no push endpoint / keys, no calendar-feed token hash, no push delivery log.
 */
const SECTIONS = [
  {
    key: "events",
    label: "Lịch",
    table: "events",
    columns:
      "id, title, note, start_at, end_at, color, repeat_days, repeat_until, remind_before_minutes, created_at, updated_at",
    order: "start_at",
  },
  {
    key: "tasks",
    label: "Công việc",
    table: "tasks",
    columns:
      "id, title, note, due_at, status, priority, completed_at, remind_before_minutes, repeat, created_at, updated_at",
    order: "created_at",
  },
  {
    key: "taskSteps",
    label: "Việc con",
    table: "task_steps",
    columns: "id, task_id, title, done, position, created_at",
    order: "created_at",
  },
  {
    key: "blockRules",
    label: "Luật chặn web",
    table: "block_rules",
    columns: "id, domain, days_of_week, start_time, end_time, enabled, created_at, updated_at",
    order: "created_at",
  },
  {
    key: "focusSessions",
    label: "Phiên tập trung",
    table: "focus_sessions",
    columns: "id, task_id, minutes, ended_at",
    order: "ended_at",
  },
  {
    key: "customReminders",
    label: "Nhắc nhở riêng",
    table: "reminders",
    columns: "id, title, note, remind_at, repeat, created_at",
    order: "remind_at",
  },
  {
    key: "notificationDevices",
    label: "Thiết bị nhận thông báo",
    table: "push_subscriptions",
    columns: "user_agent, created_at",
    order: "created_at",
  },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];
type Row = Record<string, unknown>;

export type AccountExport = {
  app: "STAYON";
  exportedAt: string;
  note: string;
  profile: Row | null;
  summary: Record<string, number>;
  /** Sections that could not be read (e.g. a migration not run yet), so their list is empty. */
  unavailable: string[];
} & Record<SectionKey, Row[]>;

async function readRows(
  supabase: SupabaseClient,
  section: (typeof SECTIONS)[number],
): Promise<Row[] | null> {
  try {
    const { data, error } = await supabase
      .from(section.table)
      .select(section.columns)
      .order(section.order, { ascending: true });
    return error ? null : ((data ?? []) as unknown as Row[]);
  } catch {
    return null;
  }
}

/**
 * Everything the signed-in user has in STAYON. Runs as that user, so RLS returns only their
 * own rows; a section that fails is left empty and named in `unavailable`.
 */
export async function buildAccountExport(
  supabase: SupabaseClient,
  userId: string,
  now: Date,
): Promise<AccountExport> {
  const [profileResult, ...sections] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, timezone, created_at")
      .eq("id", userId)
      .maybeSingle()
      .then(
        ({ data, error }) => (error ? null : ((data ?? null) as Row | null)),
        () => null,
      ),
    ...SECTIONS.map((section) => readRows(supabase, section)),
  ]);

  const summary: Record<string, number> = {};
  const unavailable: string[] = [];
  const lists = {} as Record<SectionKey, Row[]>;
  SECTIONS.forEach((section, index) => {
    const rows = sections[index];
    if (rows === null) unavailable.push(section.label);
    lists[section.key] = rows ?? [];
    summary[section.label] = rows?.length ?? 0;
  });

  return {
    app: "STAYON",
    exportedAt: now.toISOString(),
    note: "Bản sao dữ liệu STAYON của bạn. Thời gian lưu theo giờ UTC (giờ Việt Nam = UTC + 7).",
    profile: profileResult,
    summary,
    unavailable,
    ...lists,
  };
}

/** `stayon-du-lieu-2026-12-08.json` (or `.xlsx`), dated in the user's time zone. */
export function exportFileName(
  now: Date,
  timeZone: string,
  extension: "json" | "xlsx" = "json",
): string {
  return `stayon-du-lieu-${toDateKey(now, timeZone)}.${extension}`;
}
