import Link from "next/link";

import { Icon, type IconName } from "@/components/ui/Icon";
import type { UpcomingDay } from "@/lib/reminders/page";
import type { ReminderSource } from "@/lib/reminders/schedule";

const SOURCES: Record<ReminderSource, { label: string; icon: IconName; tone: string }> = {
  event: { label: "Lịch", icon: "calendar", tone: "bg-teal-50 text-teal-700" },
  task: { label: "Công việc", icon: "check", tone: "bg-amber-50 text-amber-800" },
  custom: { label: "Nhắc riêng", icon: "bell", tone: "bg-brand-50 text-brand-700" },
};

/** The next days' reminders from events, tasks and the user's own, grouped by day (Task 16.1). */
export function UpcomingReminders({ days }: { days: UpcomingDay[] }) {
  if (days.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-ink-muted">
        Không có nhắc nhở nào trong 7 ngày tới. Đặt “Nhắc trước” khi thêm lịch hay công việc, hoặc
        tạo một nhắc nhở riêng.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {days.map((day) => (
        <section key={day.dayKey} aria-labelledby={`upcoming-${day.dayKey}`}>
          <h3 id={`upcoming-${day.dayKey}`} className="mb-2 text-sm font-semibold text-ink-muted">
            {day.label}
          </h3>
          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
            {day.items.map((item) => {
              const source = SOURCES[item.source];
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-brand-50/60"
                  >
                    <span className="w-12 shrink-0 pt-0.5 font-semibold tabular-nums">
                      {item.time}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{item.title}</span>
                      <span className="block text-sm text-ink-muted">{item.body}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${source.tone}`}
                    >
                      <Icon name={source.icon} className="size-3.5" />
                      {source.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
