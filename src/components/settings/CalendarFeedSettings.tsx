"use client";

import { useState, useTransition } from "react";

import {
  type CalendarFeedResult,
  createCalendarFeed,
  deleteCalendarFeed,
} from "@/app/(app)/settings/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

type CalendarFeedSettingsProps = {
  /** When the current link was made (ISO), or null when there is none. */
  createdAt: string | null;
  timeZone: string;
};

type Confirming = "replace" | "off" | null;

const QUESTIONS: Record<Exclude<Confirming, null>, { text: string; button: string }> = {
  replace: {
    text: "Tạo link mới? Link cũ ngừng hoạt động ngay, các lịch đã đăng ký bằng link cũ sẽ không cập nhật nữa.",
    button: "Tạo link mới",
  },
  off: {
    text: "Tắt đồng bộ? Link hiện tại ngừng hoạt động ngay.",
    button: "Tắt đồng bộ",
  },
};

/**
 * Cài đặt → Đồng bộ lịch (Task 12.2): make, replace or turn off the secret link that calendar
 * apps subscribe to. Only the hash is stored, so a new link is shown once, right after it is made.
 */
export function CalendarFeedSettings({ createdAt, timeZone }: CalendarFeedSettingsProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<CalendarFeedResult>) => {
    setError(null);
    setCopied(false);
    startTransition(async () => {
      const result = await action();
      setConfirming(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setUrl(result.url ?? null);
    });
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Không sao chép được. Hãy chọn link và sao chép bằng tay.");
    }
  };

  const madeAt = createdAt
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone,
      }).format(new Date(createdAt))
    : null;

  return (
    <section
      aria-labelledby="calendar-feed-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id="calendar-feed-title" className="text-lg font-semibold">
          Đồng bộ lịch
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Link bí mật để Google Calendar, lịch iPhone hay Outlook tự cập nhật thời khóa biểu và hạn
          chót công việc của bạn.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {url ? (
        <div className="flex flex-col gap-3">
          <Alert tone="success">
            Đã tạo link. Sao chép ngay: vì lý do bảo mật, link chỉ hiện một lần.
          </Alert>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={url}
              aria-label="Link đồng bộ lịch"
              onFocus={(event) => event.currentTarget.select()}
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 font-mono text-sm text-ink outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
            />
            <Button onClick={() => void copy()}>{copied ? "Đã sao chép ✓" : "Sao chép"}</Button>
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-ink-muted">
            <li>
              <span className="font-medium text-ink">Google Calendar</span> (trên máy tính): Lịch
              khác → <span className="font-medium">+</span> → Từ URL → dán link → Thêm lịch. Google
              tự cập nhật vài giờ một lần.
            </li>
            <li>
              <span className="font-medium text-ink">iPhone</span>: Cài đặt → Lịch → Tài khoản →
              Thêm tài khoản → Khác → Thêm lịch đã đăng ký.
            </li>
            <li>Không gửi link này cho người khác: ai có link đều xem được lịch của bạn.</li>
          </ul>
        </div>
      ) : createdAt ? (
        <p className="text-sm">
          <span className="font-medium text-teal-700">Đồng bộ đang bật</span>
          <span className="text-ink-muted"> · link tạo lúc {madeAt}.</span>
          <span className="block text-ink-muted">
            Quên link? Tạo link mới rồi thêm lại vào ứng dụng lịch.
          </span>
        </p>
      ) : (
        <p className="text-sm text-ink-muted">Chưa bật. Bấm nút dưới để tạo link.</p>
      )}

      {confirming ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">{QUESTIONS[confirming].text}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(null)} disabled={pending}>
              Không
            </Button>
            <Button
              autoFocus
              disabled={pending}
              onClick={() => run(confirming === "off" ? deleteCalendarFeed : createCalendarFeed)}
            >
              {pending ? "Đang lưu…" : QUESTIONS[confirming].button}
            </Button>
          </div>
        </div>
      ) : createdAt || url ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setConfirming("replace")}>
            Tạo link mới
          </Button>
          <Button
            variant="ghost"
            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            onClick={() => setConfirming("off")}
          >
            Tắt đồng bộ
          </Button>
        </div>
      ) : (
        <div>
          <Button disabled={pending} onClick={() => run(createCalendarFeed)}>
            {pending ? "Đang tạo…" : "Tạo link đồng bộ"}
          </Button>
        </div>
      )}
    </section>
  );
}
