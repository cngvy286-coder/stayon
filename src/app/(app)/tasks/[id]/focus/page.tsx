import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { FocusSession } from "@/components/focus-session/FocusSession";
import { getBlockRules } from "@/lib/data/blockRules";
import { getUserTimezone } from "@/lib/data/events";
import { getTask } from "@/lib/data/tasks";

export const metadata: Metadata = { title: "Phiên tập trung" };

export default function FocusSessionPage({ params }: PageProps<"/tasks/[id]/focus">) {
  // The task id comes from the URL, so it is read inside Suspense (Partial Prefetching).
  return (
    <Suspense fallback={<FocusSessionSkeleton />}>
      <FocusSessionLoader params={params} />
    </Suspense>
  );
}

async function FocusSessionLoader({ params }: { params: Promise<{ id: string }> }) {
  // Depends on the signed-in user and the current time: never prerender.
  await connection();
  const { id } = await params;
  const [task, rules, timeZone] = await Promise.all([
    getTask(id),
    getBlockRules(),
    getUserTimezone(),
  ]);
  if (!task) notFound();

  return (
    <FocusSession
      task={{ id: task.id, title: task.title, note: task.note, status: task.status }}
      rules={rules.filter((rule) => rule.enabled)}
      nowIso={new Date().toISOString()}
      timeZone={timeZone}
    />
  );
}

function FocusSessionSkeleton() {
  return (
    <div
      aria-label="Đang mở phiên tập trung"
      className="fixed inset-0 z-40 grid place-items-center bg-linear-to-br from-night via-night-brand-900 to-night-brand-800"
    >
      <div className="h-24 w-72 animate-pulse rounded-3xl bg-white/10" />
    </div>
  );
}
