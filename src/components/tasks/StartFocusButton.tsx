"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { useLocalStorage } from "@/hooks/useLocalStorage";

export const SKIP_NO_RULES_KEY = "stayon:skip-no-rules-reminder";

type StartFocusButtonProps = {
  taskId: string;
  taskTitle: string;
  /** Whether the user has at least one block rule switched on. */
  hasEnabledRules: boolean;
};

/**
 * "▶ Tập trung": opens the focus screen for this task. Without any block rule it first
 * suggests adding one (skippable, with "Không nhắc lại").
 */
export function StartFocusButton({ taskId, taskTitle, hasEnabledRules }: StartFocusButtonProps) {
  const router = useRouter();
  const [skipReminder, setSkipReminder] = useLocalStorage(SKIP_NO_RULES_KEY);
  const [asking, setAsking] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const sessionUrl = `/tasks/${taskId}/focus`;

  const start = () => {
    if (!hasEnabledRules && skipReminder !== "1") setAsking(true);
    else router.push(sessionUrl);
  };

  const skip = () => {
    if (dontAskAgain) setSkipReminder("1");
    setAsking(false);
    router.push(sessionUrl);
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        aria-label={`Tập trung: ${taskTitle}`}
        title="Bắt đầu phiên tập trung"
        className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 transition-colors hover:bg-brand-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        <Icon name="play" className="size-3" />
        Tập trung
      </button>

      <Modal open={asking} onClose={() => setAsking(false)} title="Bạn chưa có luật chặn web nào">
        <div className="flex flex-col gap-4">
          <p className="text-ink-muted">
            Thêm luật để chặn những trang hay làm bạn xao nhãng (facebook.com, youtube.com…) trong
            lúc tập trung. Bạn vẫn có thể bỏ qua và bắt đầu ngay.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={dontAskAgain}
              onChange={(event) => setDontAskAgain(event.target.checked)}
              className="size-4 accent-brand-600"
            />
            Không nhắc lại
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={skip}>
              Bỏ qua
            </Button>
            <ButtonLink href="/focus">Thêm luật</ButtonLink>
          </div>
        </div>
      </Modal>
    </>
  );
}
