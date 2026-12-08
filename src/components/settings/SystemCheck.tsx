import type {
  CheckItem,
  CheckStatus,
  SystemCheck as SystemCheckResult,
} from "@/lib/data/systemCheck";

const BADGES: Record<CheckStatus, { text: string; className: string }> = {
  ok: { text: "✓ Sẵn sàng", className: "bg-teal-50 text-teal-700" },
  missing: { text: "✕ Cần sửa", className: "bg-rose-50 text-rose-700" },
  unknown: { text: "? Chưa rõ", className: "bg-amber-50 text-amber-800" },
  manual: { text: "Tự kiểm tay", className: "bg-brand-50 text-brand-700" },
};

function Item({ item }: { item: CheckItem }) {
  const badge = BADGES[item.status];
  return (
    <li className="flex flex-col gap-1 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{item.label}</span>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.text}
        </span>
      </div>
      {item.fix && (
        <p className="text-sm text-ink-muted">
          {item.fix}{" "}
          {item.guide && (
            <a
              href={item.guide.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand-700 underline-offset-2 hover:underline"
            >
              {item.guide.label} ↗
            </a>
          )}
        </p>
      )}
    </li>
  );
}

/**
 * Cài đặt → Kiểm tra hệ thống (Task 15.1): whether every migration has been run and push is
 * configured, with how to fix what is missing. Shows only ready / missing, never a secret.
 */
export function SystemCheck({ check }: { check: SystemCheckResult }) {
  const { groups, problems } = check;
  return (
    <section
      aria-labelledby="system-check-title"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id="system-check-title" className="text-lg font-semibold">
          Kiểm tra hệ thống
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Trước khi mời người khác dùng STAYON: các phần cài đặt đã đủ chưa.
        </p>
      </div>

      <p
        role="status"
        className={`rounded-xl px-3 py-2 text-sm font-medium ${
          problems === 0 ? "bg-teal-50 text-teal-800" : "bg-rose-50 text-rose-800"
        }`}
      >
        {problems === 0
          ? "Mọi thứ tự kiểm được đều đã sẵn sàng. Còn các mục “Tự kiểm tay” bên dưới."
          : `Còn ${problems} mục cần sửa.`}
      </p>

      {groups.map((group) => (
        <div key={group.title}>
          <h3 className="text-sm font-semibold text-ink-muted">{group.title}</h3>
          <ul className="divide-y divide-line">
            {group.items.map((item) => (
              <Item key={item.id} item={item} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
