import { formatTime, isRuleActive, timeToMinutes } from "@/lib/focus/rules";
import { minutesOfDay } from "@/lib/utils/date";

/** The fields of a block rule the extension needs (enabled rules only are synced). */
export type SyncedRule = {
  domain: string;
  days_of_week: number[];
  start_time: string;
  end_time: string;
  enabled: boolean;
};

/** A domain blocked right now and until when (local "HH:mm"). */
export type ActiveBlock = { domain: string; until: string };

/** Minutes from now until the rule's current window ends (only call for an active rule). */
function minutesUntilEnd(rule: SyncedRule, now: Date, timeZone: string): number {
  const minute = minutesOfDay(now, timeZone);
  const end = timeToMinutes(rule.end_time);
  // Overnight window seen before midnight: ends tomorrow.
  return end > minute ? end - minute : end + 24 * 60 - minute;
}

/**
 * Domains to block right now, each with the time its block ends.
 * Several active rules for one domain collapse into one entry ending at the latest time.
 */
export function activeBlocks(rules: SyncedRule[], now: Date, timeZone: string): ActiveBlock[] {
  const latest = new Map<string, { minutesLeft: number; until: string }>();

  for (const rule of rules) {
    if (!isRuleActive(rule, now, timeZone)) continue;
    const minutesLeft = minutesUntilEnd(rule, now, timeZone);
    const current = latest.get(rule.domain);
    if (!current || minutesLeft > current.minutesLeft) {
      latest.set(rule.domain, { minutesLeft, until: formatTime(rule.end_time) });
    }
  }

  return [...latest.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([domain, { until }]) => ({ domain, until }));
}

/** Page shown instead of a blocked site. */
export function blockedPagePath(block: ActiveBlock): string {
  const params = new URLSearchParams({ domain: block.domain, until: block.until });
  return `/blocked.html?${params.toString()}`;
}

/**
 * declarativeNetRequest rules for the active blocks: redirect top-level navigations to the
 * domain and all its subdomains (requestDomains matches both) to the "Đang tập trung" page.
 * Ids are 1..n in domain order, so the same set of blocks always produces the same rules.
 */
export function buildDynamicRules(blocks: ActiveBlock[]): chrome.declarativeNetRequest.Rule[] {
  return blocks.map((block, index) => ({
    id: index + 1,
    priority: 1,
    action: {
      type: "redirect" as chrome.declarativeNetRequest.RuleActionType,
      redirect: { extensionPath: blockedPagePath(block) },
    },
    condition: {
      requestDomains: [block.domain],
      resourceTypes: ["main_frame" as chrome.declarativeNetRequest.ResourceType],
    },
  }));
}

/** Does `hostname` belong to `domain` (the domain itself or a subdomain)? */
export function matchesDomain(hostname: string, domain: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host === domain || host.endsWith(`.${domain}`);
}
