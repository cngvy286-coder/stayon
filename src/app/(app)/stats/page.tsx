import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { StatsView } from "@/components/stats/StatsView";
import { getUserTimezone } from "@/lib/data/events";
import { getFocusSessions } from "@/lib/data/focusSessions";
import { getTaskStats } from "@/lib/data/tasks";
import { buildFocusStats } from "@/lib/stats/focusStats";
import { buildTaskStats, statsStartKey } from "@/lib/stats/taskStats";
import { startOfDayInZone, toDateKey } from "@/lib/utils/date";

export const metadata: Metadata = { title: "Thống kê" };

export default function StatsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Thống kê</h1>
        <p className="mt-1 text-ink-muted">
          Nhìn lại những việc bạn đã hoàn thành và thời gian bạn đã tập trung.
        </p>
      </div>

      {/* Depends on the signed-in user and the current time. */}
      <Suspense fallback={<StatsSkeleton />}>
        <StatsLoader />
      </Suspense>
    </div>
  );
}

async function StatsLoader() {
  await connection();
  const timeZone = await getUserTimezone();
  const now = new Date();
  const since = startOfDayInZone(statsStartKey(toDateKey(now, timeZone)), timeZone);
  const [tasks, sessions] = await Promise.all([getTaskStats(since, now), getFocusSessions(since)]);

  return (
    <StatsView
      stats={buildTaskStats(tasks, now, timeZone)}
      focus={buildFocusStats(sessions, now, timeZone)}
    />
  );
}

function StatsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Đang tải thống kê">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-brand-50" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-56 rounded-2xl bg-brand-50" />
        <div className="h-56 rounded-2xl bg-brand-50" />
      </div>
    </div>
  );
}
