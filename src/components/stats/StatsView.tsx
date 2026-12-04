import { ProgressBar } from "@/components/dashboard/ProgressBar";
import { StatTile } from "@/components/dashboard/StatTile";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { type FocusStats, formatDuration } from "@/lib/stats/focusStats";
import type { TaskStats } from "@/lib/stats/taskStats";
import { formatDayMonth, formatWeekRange } from "@/lib/utils/date";
import type { TaskPriority } from "@/types/task";

import { BarChart } from "./BarChart";

const PRIORITY_ROWS: { key: TaskPriority; label: string }[] = [
  { key: "high", label: "Cao" },
  { key: "medium", label: "Trung bình" },
  { key: "low", label: "Thấp" },
];

/** "+3 so với tuần trước" / "−2 so với tuần trước" / "Bằng tuần trước". */
function weekChange(thisWeek: number, lastWeek: number, format: (n: number) => string = String) {
  const diff = thisWeek - lastWeek;
  if (diff === 0) return "Bằng tuần trước";
  return `${diff > 0 ? "+" : "−"}${format(Math.abs(diff))} so với tuần trước`;
}

type StatsViewProps = { stats: TaskStats; focus: FocusStats };

/** The Thống kê page body, from already computed statistics (Tasks 9.1, 9.2). */
export function StatsView({ stats, focus }: StatsViewProps) {
  if (stats.totalDone === 0 && focus.total === 0) {
    return (
      <section className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line bg-surface p-6">
        <h2 className="text-lg font-semibold">Chưa có gì để thống kê</h2>
        <p className="text-ink-muted">
          Khi bạn đánh dấu xong công việc, STAYON sẽ vẽ biểu đồ ngày, tuần và chuỗi ngày chăm chỉ
          của bạn ở đây.
          {stats.overdue > 0 && ` Hiện có ${stats.overdue} việc quá hạn đang chờ bạn.`}
        </p>
        <ButtonLink href="/tasks">Đến Công việc</ButtonLink>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <TaskSection stats={stats} />
      <FocusSection focus={focus} />
    </div>
  );
}

function TaskSection({ stats }: { stats: TaskStats }) {
  const recentPriority = PRIORITY_ROWS.reduce((sum, row) => sum + stats.priority[row.key], 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Xong tuần này"
          icon="check"
          tone="bg-brand-50 text-brand-600"
          value={`${stats.thisWeek} việc`}
          detail={weekChange(stats.thisWeek, stats.lastWeek)}
        />
        <StatTile
          label="Đúng hạn (30 ngày)"
          icon="tick"
          tone="bg-teal-50 text-teal-600"
          value={stats.onTime.percent === null ? "—" : `${stats.onTime.percent}%`}
          detail={
            stats.onTime.total === 0
              ? "Chưa có việc có hạn chót đã xong"
              : `${stats.onTime.onTime} / ${stats.onTime.total} việc có hạn chót`
          }
        />
        <StatTile
          label="Chuỗi ngày"
          icon="repeat"
          tone="bg-amber-50 text-amber-600"
          value={`${stats.streak}${stats.streakCapped ? "+" : ""} ngày`}
          detail={
            stats.streak === 0
              ? "Xong 1 việc hôm nay để bắt đầu chuỗi"
              : "Liên tiếp có ít nhất 1 việc xong"
          }
        />
        <StatTile
          label="Đang quá hạn"
          icon="bell"
          tone="bg-rose-50 text-rose-600"
          value={`${stats.overdue} việc`}
          detail={
            stats.overdue > 0 ? (
              <span className="font-semibold text-rose-700">Xem trong Công việc</span>
            ) : (
              "Không có việc quá hạn"
            )
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BarChart
          title="7 ngày qua"
          unit="việc xong"
          bars={stats.days.map((day) => ({
            label: day.label,
            description: `${day.isToday ? "Hôm nay" : day.label} ${formatDayMonth(day.key)}`,
            value: day.count,
            highlight: day.isToday,
          }))}
        />
        <BarChart
          title="8 tuần qua"
          unit="việc xong"
          bars={stats.weeks.map((week) => ({
            label: week.label,
            description: `${week.isCurrent ? "Tuần này" : "Tuần"} ${formatWeekRange(week.start)}`,
            value: week.count,
            highlight: week.isCurrent,
          }))}
        />
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold">Theo mức ưu tiên (30 ngày)</h2>
        {recentPriority === 0 ? (
          <p className="text-sm text-ink-muted">Chưa có việc nào xong trong 30 ngày qua.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {PRIORITY_ROWS.map((row) => {
              const count = stats.priority[row.key];
              const percent = Math.round((count / recentPriority) * 100);
              return (
                <li key={row.key} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-sm">
                    <span>{row.label}</span>
                    <span className="text-ink-muted tabular-nums">
                      {count} việc · {percent}%
                    </span>
                  </div>
                  <ProgressBar percent={percent} label={`Ưu tiên ${row.label}`} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/** "Thời gian tập trung": minutes of finished Pomodoro focus phases (Task 9.2). */
function FocusSection({ focus }: { focus: FocusStats }) {
  return (
    <section aria-labelledby="focus-stats-title" className="flex flex-col gap-6">
      <div>
        <h2 id="focus-stats-title" className="text-xl font-bold tracking-tight">
          Thời gian tập trung
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Cộng các phiên Tập trung của Pomodoro đã chạy hết giờ.
        </p>
      </div>

      {focus.total === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line bg-surface p-6">
          <p className="text-ink-muted">
            Chưa có phiên tập trung nào. Mở Công việc, bấm ▶ Tập trung ở một việc và chạy hết một
            phiên để thấy số phút ở đây.
          </p>
          <ButtonLink href="/tasks">Đến Công việc</ButtonLink>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label="Tập trung hôm nay"
              icon="play"
              tone="bg-brand-50 text-brand-600"
              value={formatDuration(focus.today)}
              detail={focus.today === 0 ? "Chưa có phiên nào hôm nay" : "Các phiên đã chạy hết giờ"}
            />
            <StatTile
              label="Tập trung tuần này"
              icon="calendar"
              tone="bg-teal-50 text-teal-600"
              value={formatDuration(focus.thisWeek)}
              detail={weekChange(focus.thisWeek, focus.lastWeek, formatDuration)}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <BarChart
              title="Phút tập trung 7 ngày qua"
              unit="phút"
              bars={focus.days.map((day) => ({
                label: day.label,
                description: `${day.isToday ? "Hôm nay" : day.label} ${formatDayMonth(day.key)}`,
                value: day.count,
                highlight: day.isToday,
              }))}
            />
            <BarChart
              title="Phút tập trung 8 tuần qua"
              unit="phút"
              bars={focus.weeks.map((week) => ({
                label: week.label,
                description: `${week.isCurrent ? "Tuần này" : "Tuần"} ${formatWeekRange(week.start)}`,
                value: week.count,
                highlight: week.isCurrent,
              }))}
            />
          </div>
        </>
      )}
    </section>
  );
}
