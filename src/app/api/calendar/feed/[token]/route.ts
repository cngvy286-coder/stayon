import { connection } from "next/server";

import { tokenFromSegment } from "@/lib/calendar/feed";
import { type IcsTask, buildIcs } from "@/lib/calendar/ics";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/utils/date";
import type { CalendarEvent } from "@/types/event";

type FeedData = { time_zone: string; events: CalendarEvent[]; tasks: IcsTask[] };

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * GET /api/calendar/feed/<token>.ics — the subscribed calendar (Task 12.2). Calendar apps are not
 * signed in: the secret token is the key. The data comes from calendar_feed(token), which only
 * returns the calendar of the token's owner (no service_role key).
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/calendar/feed/[token]">) {
  await connection();

  const token = tokenFromSegment((await ctx.params).token);
  if (!token) return notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_feed", { p_token: token });
  if (error) {
    console.error("calendar_feed failed:", error.code, error.message);
    return new Response("Calendar unavailable", { status: 503 });
  }
  const feed = data as FeedData | null;
  if (!feed) return notFound();

  const timeZone = isValidTimeZone(feed.time_zone) ? feed.time_zone : DEFAULT_TIMEZONE;
  const body = buildIcs({ events: feed.events, tasks: feed.tasks, timeZone, now: new Date() });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="stayon.ics"',
      // Calendar apps poll on their own schedule; a short private cache is enough.
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
