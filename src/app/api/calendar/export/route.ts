import { connection } from "next/server";

import { buildIcs } from "@/lib/calendar/ics";
import { getEventsForExport, getUserTimezone } from "@/lib/data/events";
import { getOpenTasksWithDeadline } from "@/lib/data/tasks";
import { createClient } from "@/lib/supabase/server";
import { toDateKey } from "@/lib/utils/date";

/** One-off events from this many days ago are included. */
const EXPORT_PAST_DAYS = 30;

/**
 * GET /api/calendar/export — the signed-in user's timetable and open task deadlines as
 * `stayon.ics` (Task 12.1). A Route Handler because a file download is a GET, not a mutation.
 */
export async function GET() {
  // Per-user and time-dependent: always run at request time.
  await connection();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const timeZone = await getUserTimezone();
  const now = new Date();
  const todayKey = toDateKey(now, timeZone);
  const since = new Date(now.getTime() - EXPORT_PAST_DAYS * 24 * 60 * 60 * 1000);

  const [events, tasks] = await Promise.all([
    getEventsForExport(since, todayKey),
    getOpenTasksWithDeadline(),
  ]);

  return new Response(buildIcs({ events, tasks, timeZone, now }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="stayon.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
