/**
 * A row of public.block_rules (focus mode).
 * Block `domain` and its subdomains on `days_of_week` between `start_time` and `end_time`,
 * wall-clock times in the user's timezone. end_time earlier than start_time means the
 * window crosses midnight (e.g. "22:00:00" → "01:00:00").
 */
export type BlockRule = {
  id: string;
  /** Normalised hostname, e.g. "facebook.com" (lowercase, no scheme, no "www.", no path). */
  domain: string;
  /** ISO weekdays: 1 = Monday (T2) ... 7 = Sunday (CN). */
  days_of_week: number[];
  /** "HH:mm:ss" as returned by Postgres `time`. */
  start_time: string;
  end_time: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};
