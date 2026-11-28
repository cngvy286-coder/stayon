import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { SyncedRule } from "./rules";

/**
 * Minimal Supabase client for the extension, using fetch directly (no supabase-js) to keep the
 * extension small. Every request uses the user's own access token, so RLS applies.
 */

export type Session = {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
  userId: string;
  email: string;
};

/** The session is no longer valid (wrong password, revoked or expired refresh token). */
export class AuthError extends Error {}
/** Network problem or server error: worth retrying later. */
export class NetworkError extends Error {}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email hoặc mật khẩu không đúng.",
  email_not_confirmed: "Bạn chưa xác nhận email. Hãy mở hộp thư và bấm link xác nhận trước.",
  over_request_rate_limit: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
};
const OFFLINE = "Không kết nối được tới STAYON. Kiểm tra mạng rồi thử lại.";

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${SUPABASE_URL}${path}`, {
      ...init,
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new NetworkError(OFFLINE);
  }
}

async function readSession(response: Response): Promise<Session> {
  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: { id?: string; email?: string };
    error_code?: string;
  };

  if (!response.ok || !body.access_token || !body.refresh_token || !body.user?.id) {
    if (response.status >= 500) throw new NetworkError(OFFLINE);
    throw new AuthError(
      (body.error_code && MESSAGES[body.error_code]) || "Đăng nhập không thành công.",
    );
  }

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
    userId: body.user.id,
    email: body.user.email ?? "",
  };
}

export async function signInWithPassword(email: string, password: string): Promise<Session> {
  const response = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email: email.trim(), password }),
  });
  return readSession(response);
}

export async function refreshSession(refreshToken: string): Promise<Session> {
  const response = await request("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  return readSession(response);
}

/** Best effort: revoke the refresh token on the server. */
export async function signOutRemote(session: Session): Promise<void> {
  await request("/auth/v1/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}` },
  }).catch(() => undefined);
}

async function getJson<T>(session: Session, path: string): Promise<T> {
  const response = await request(path, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  if (response.status === 401) throw new AuthError("Phiên đăng nhập đã hết hạn.");
  if (!response.ok) throw new NetworkError(OFFLINE);
  return (await response.json()) as T;
}

/** The user's enabled block rules (RLS limits them to the user). */
export function fetchEnabledRules(session: Session): Promise<SyncedRule[]> {
  return getJson<SyncedRule[]>(
    session,
    "/rest/v1/block_rules?select=domain,days_of_week,start_time,end_time,enabled&enabled=eq.true",
  );
}

/** The user's IANA timezone from their profile, or null. */
export async function fetchTimezone(session: Session): Promise<string | null> {
  const rows = await getJson<{ timezone?: string }[]>(
    session,
    `/rest/v1/profiles?select=timezone&id=eq.${encodeURIComponent(session.userId)}`,
  );
  return rows[0]?.timezone ?? null;
}
