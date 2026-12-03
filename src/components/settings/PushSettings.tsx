"use client";

import { useEffect, useState } from "react";

import { removePushSubscription, savePushSubscription } from "@/app/(app)/settings/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  SERVICE_WORKER_URL,
  currentBrowser,
  detectPushSupport,
  urlBase64ToUint8Array,
} from "@/lib/push/browser";

type PushState =
  "checking" | "not-configured" | "unsupported" | "ios-needs-home-screen" | "denied" | "off" | "on";

type PushSettingsProps = {
  /** NEXT_PUBLIC_VAPID_PUBLIC_KEY; empty when push isn't set up on this server yet. */
  vapidPublicKey: string;
};

const ENABLE_ERROR = "Không bật được trên thiết bị này. Vui lòng thử lại.";

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Cài đặt → Thông báo: turn push reminders on or off for this device (Task 4.3). */
export function PushSettings({ vapidPublicKey }: PushSettingsProps) {
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justEnabled, setJustEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const decide = async (): Promise<PushState> => {
      if (!vapidPublicKey) return "not-configured";
      const support = detectPushSupport(currentBrowser());
      if (support !== "supported") return support;
      const subscription = await currentSubscription().catch(() => null);
      if (subscription && Notification.permission === "granted") {
        // Re-save quietly: keeps the server in sync, e.g. after signing in with another account.
        void savePushSubscription(subscription.toJSON());
        return "on";
      }
      return Notification.permission === "denied" ? "denied" : "off";
    };
    void decide().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey]);

  const enable = async () => {
    setBusy(true);
    setError(null);
    setJustEnabled(false);
    try {
      // Ask first, straight from the click: iPhone only shows the prompt for a user action.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
        scope: "/",
        updateViaCache: "none",
      });
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));
      const result = await savePushSubscription(subscription.toJSON());
      if (!result.ok) {
        await subscription.unsubscribe().catch(() => undefined);
        setError(result.message);
        return;
      }
      setState("on");
      setJustEnabled(true);
    } catch {
      setError(ENABLE_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setError(null);
    setJustEnabled(false);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        const result = await removePushSubscription(subscription.endpoint);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setError("Không tắt được. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="push-settings-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id="push-settings-title" className="text-lg font-semibold">
          Thông báo
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Nhận nhắc nhở lịch và công việc ngay cả khi đã đóng STAYON. Bật riêng trên từng thiết bị.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {justEnabled && (
        <Alert tone="success">Đã bật. Thiết bị này sẽ nhận nhắc nhở cả khi đóng STAYON.</Alert>
      )}

      <PushStatus state={state} busy={busy} onEnable={enable} onDisable={disable} />
    </section>
  );
}

type PushStatusProps = {
  state: PushState;
  busy: boolean;
  onEnable: () => void;
  onDisable: () => void;
};

function PushStatus({ state, busy, onEnable, onDisable }: PushStatusProps) {
  switch (state) {
    case "checking":
      return <p className="text-sm text-ink-muted">Đang kiểm tra thiết bị…</p>;
    case "not-configured":
      return (
        <p className="text-sm text-ink-muted">
          Tính năng này chưa được cấu hình trên máy chủ (thiếu khóa VAPID). Xem{" "}
          <code>docs/push.md</code>.
        </p>
      );
    case "unsupported":
      return (
        <p className="text-sm text-ink-muted">
          Trình duyệt này không hỗ trợ thông báo khi đã đóng trang. Hãy dùng Chrome, Edge hoặc
          Firefox bản mới. Trong lúc đó, nhắc nhở vẫn hiện khi bạn đang mở STAYON.
        </p>
      );
    case "ios-needs-home-screen":
      return (
        <div className="flex flex-col gap-2 text-sm">
          <p>Trên iPhone / iPad, bạn cần thêm STAYON vào Màn hình chính trước:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) ở thanh Safari.
            </li>
            <li>
              Chọn <b>Thêm vào MH chính</b> → <b>Thêm</b>.
            </li>
            <li>
              Mở STAYON từ biểu tượng mới trên Màn hình chính, vào lại <b>Cài đặt</b> và bật ở đây.
            </li>
          </ol>
          <p className="text-ink-muted">Cần iOS 16.4 trở lên.</p>
        </div>
      );
    case "denied":
      return (
        <p className="text-sm text-ink-muted">
          Thông báo đang bị chặn cho STAYON. Bấm biểu tượng ổ khóa cạnh địa chỉ trang →{" "}
          <b>Thông báo</b> → <b>Cho phép</b>, rồi tải lại trang. Trên iPhone: Cài đặt → Thông báo →
          STAYON → Cho phép thông báo.
        </p>
      );
    case "off":
      return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            Trạng thái: <b>Đang tắt</b> trên thiết bị này.
          </p>
          <Button onClick={onEnable} disabled={busy} className="self-start">
            {busy ? "Đang bật..." : "Bật nhắc nhở khi đã đóng STAYON"}
          </Button>
        </div>
      );
    case "on":
      return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            Trạng thái: <b className="text-teal-700">Đang bật</b> trên thiết bị này.
          </p>
          <Button variant="secondary" onClick={onDisable} disabled={busy} className="self-start">
            {busy ? "Đang tắt..." : "Tắt trên thiết bị này"}
          </Button>
        </div>
      );
  }
}
