"use client";

import { useOptimistic, useState, useTransition } from "react";

import { setBlockRuleEnabled } from "@/app/(app)/focus/actions";
import { Alert } from "@/components/ui/Alert";
import { notifyExtension } from "@/lib/focus/extensionSignal";
import type { BlockRule } from "@/types/blockRule";

import { RuleItem } from "./RuleItem";

type RuleListProps = {
  rules: BlockRule[];
  /** Server time (ISO) for the "Đang chặn" badge, so server and client render the same. */
  nowIso: string;
  timeZone: string;
};

/**
 * The user's rules. Turning a rule on/off updates the switch immediately (optimistic)
 * while the Server Action saves it; on failure it flips back and an error is shown.
 */
export function RuleList({ rules, nowIso, timeZone }: RuleListProps) {
  const now = new Date(nowIso);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimisticRules, setEnabled] = useOptimistic(
    rules,
    (current, change: { id: string; enabled: boolean }) =>
      current.map((rule) => (rule.id === change.id ? { ...rule, enabled: change.enabled } : rule)),
  );

  const toggle = (id: string, enabled: boolean) => {
    setError(null);
    startTransition(async () => {
      setEnabled({ id, enabled });
      const result = await setBlockRuleEnabled(id, enabled);
      if (result.ok) notifyExtension();
      else setError(result.message);
    });
  };

  if (optimisticRules.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 px-5 py-8 text-center text-brand-700">
        <p className="font-semibold">Chưa có luật chặn nào.</p>
        <p className="mt-1 text-sm">
          Bấm <span className="font-semibold">Thêm luật</span> và thử với những trang hay làm bạn
          xao nhãng: facebook.com, youtube.com, tiktok.com…
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="error">{error}</Alert>}
      <ul className="flex flex-col gap-2">
        {optimisticRules.map((rule) => (
          <RuleItem
            key={rule.id}
            rule={rule}
            now={now}
            timeZone={timeZone}
            onToggle={(enabled) => toggle(rule.id, enabled)}
          />
        ))}
      </ul>
    </div>
  );
}
