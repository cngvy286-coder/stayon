"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { formatTime, isRuleActive } from "@/lib/focus/rules";
import type { BlockRule } from "@/types/blockRule";

type ActiveBlocksListProps = {
  rules: BlockRule[];
  /** Server time, so the first render matches the server. */
  nowIso: string;
  timeZone: string;
};

/** One entry per domain blocked right now, ending at the latest end time among its rules. */
export function activeDomains(rules: BlockRule[], now: Date, timeZone: string) {
  const byDomain = new Map<string, string>();
  for (const rule of rules) {
    if (!isRuleActive(rule, now, timeZone)) continue;
    const until = formatTime(rule.end_time);
    const current = byDomain.get(rule.domain);
    if (!current || until > current) byDomain.set(rule.domain, until);
  }
  return [...byDomain]
    .map(([domain, until]) => ({ domain, until }))
    .sort((a, b) => a.domain.localeCompare(b.domain));
}

/** "Đang chặn": sites blocked by the user's rules at this moment, refreshed every 30 seconds. */
export function ActiveBlocksList({ rules, nowIso, timeZone }: ActiveBlocksListProps) {
  const [now, setNow] = useState(() => new Date(nowIso));

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const blocks = activeDomains(rules, now, timeZone);

  return (
    <section
      aria-labelledby="blocks-title"
      className="flex flex-col gap-3 rounded-2xl bg-white/10 p-4"
    >
      <h2 id="blocks-title" className="flex items-center gap-2 text-sm font-semibold">
        <Icon name="shield" className="size-4" />
        Đang chặn
      </h2>
      {blocks.length === 0 ? (
        <p className="text-sm text-white/75">
          Không có trang nào bị chặn lúc này.{" "}
          <Link href="/focus" className="font-semibold underline">
            Thêm luật chặn
          </Link>
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5 text-sm">
          {blocks.map((block) => (
            <li key={block.domain} className="flex items-center justify-between gap-3">
              <span className="truncate font-medium">{block.domain}</span>
              <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-xs tabular-nums">
                đến {block.until}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-white/60">Cần tiện ích STAYON Focus trên Chrome để chặn thật.</p>
    </section>
  );
}
