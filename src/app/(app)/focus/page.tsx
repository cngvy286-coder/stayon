import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AddRuleButton } from "@/components/focus/AddRuleButton";
import { RuleList } from "@/components/focus/RuleList";
import { Icon } from "@/components/ui/Icon";
import { getBlockRules } from "@/lib/data/blockRules";
import { getUserTimezone } from "@/lib/data/events";
import { EXTENSION_GUIDE_URL } from "@/lib/focus/extensionGuide";

export const metadata: Metadata = { title: "Tập trung" };

export default function FocusPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tập trung</h1>
          <p className="mt-1 text-ink-muted">
            Chặn những trang web gây xao nhãng trong khung giờ bạn chọn.
          </p>
        </div>
        <AddRuleButton />
      </div>

      <p className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-sky-600" />
        <span>
          Trang này lưu các luật chặn của bạn. Để <b>chặn thật</b> trên Chrome, hãy cài tiện ích{" "}
          <b>STAYON Focus</b> và đăng nhập cùng tài khoản: tiện ích tự đọc các luật đang bật ở đây
          (cập nhật ngay khi bạn đổi luật).{" "}
          <a
            href={EXTENSION_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            Cách cài tiện ích
          </a>
        </span>
      </p>

      {/* The list depends on the signed-in user and the current time. */}
      <Suspense fallback={<RuleListSkeleton />}>
        <RuleListLoader />
      </Suspense>
    </div>
  );
}

async function RuleListLoader() {
  // Per-user and time-dependent ("Đang chặn"): never prerender.
  await connection();
  const timeZone = await getUserTimezone();
  const now = new Date();
  const rules = await getBlockRules();
  return <RuleList rules={rules} nowIso={now.toISOString()} timeZone={timeZone} />;
}

function RuleListSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-2" aria-label="Đang tải luật chặn">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 rounded-xl bg-brand-50" />
      ))}
    </div>
  );
}
