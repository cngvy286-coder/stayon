"use client";

import { useCallback, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { crossesMidnight, formatDays, formatTime, isRuleActive } from "@/lib/focus/rules";
import type { BlockRule } from "@/types/blockRule";

import { EditRuleModal } from "./EditRuleModal";

type RuleItemProps = {
  rule: BlockRule;
  now: Date;
  timeZone: string;
  onToggle: (enabled: boolean) => void;
};

/** One rule: domain (opens the editor), weekdays, time window, "Đang chặn" badge and an on/off switch. */
export function RuleItem({ rule, now, timeZone, onToggle }: RuleItemProps) {
  const [editing, setEditing] = useState(false);
  const closeEditor = useCallback(() => setEditing(false), []);
  const active = isRuleActive(rule, now, timeZone);

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border bg-surface px-4 py-3 transition-opacity ${
        active ? "border-rose-200" : "border-line"
      } ${rule.enabled ? "" : "opacity-60"}`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg ${
          rule.enabled ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-500"
        }`}
      >
        <Icon name="shield" className="size-4.5" />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Sửa luật chặn ${rule.domain}`}
            className="min-w-0 cursor-pointer truncate text-left font-semibold hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            {rule.domain}
          </button>
          {active && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
              Đang chặn
            </span>
          )}
        </div>
        <p className="text-sm text-ink-muted tabular-nums">
          {formatDays(rule.days_of_week)} · {formatTime(rule.start_time)} –{" "}
          {formatTime(rule.end_time)}
          {crossesMidnight(rule) && " (qua đêm)"}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={rule.enabled}
        aria-label={`Bật luật chặn ${rule.domain}`}
        onClick={() => onToggle(!rule.enabled)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
          rule.enabled ? "bg-brand-600" : "bg-slate-300"
        }`}
      >
        <span
          aria-hidden
          className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${
            rule.enabled ? "translate-x-5.5" : "translate-x-0.5"
          }`}
        />
      </button>

      <EditRuleModal rule={rule} open={editing} onClose={closeEditor} />
    </li>
  );
}
