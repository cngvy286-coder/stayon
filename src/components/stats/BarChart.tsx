export type Bar = {
  /** Short label under the bar: "T2", "30/11". */
  label: string;
  /** Full description for screen readers: "Thứ Hai 30/11". */
  description: string;
  value: number;
  /** Today / this week: drawn darker. */
  highlight?: boolean;
};

type BarChartProps = {
  title: string;
  bars: Bar[];
  /** Unit after each number for screen readers: "việc". */
  unit: string;
};

/**
 * A small column chart built from plain elements (no chart library). Bar heights are SVG
 * attributes, so no inline styles are needed. Each column reads as "label: N unit".
 */
export function BarChart({ title, bars, unit }: BarChartProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <ol className="flex items-end gap-1.5 sm:gap-3" aria-label={title}>
        {bars.map((bar) => {
          // At least a sliver for non-zero values so they never look like zero.
          const height = bar.value === 0 ? 0 : Math.max(4, Math.round((bar.value / max) * 100));
          return (
            <li
              key={bar.description}
              className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
              aria-label={`${bar.description}: ${bar.value} ${unit}`}
            >
              <span
                aria-hidden="true"
                className={`text-xs tabular-nums ${bar.highlight ? "font-bold text-brand-700" : "text-ink-muted"}`}
              >
                {bar.value}
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 10 100"
                preserveAspectRatio="none"
                className="h-28 w-full max-w-10 overflow-visible"
              >
                <rect x="0" y="0" width="10" height="100" rx="1.5" className="fill-brand-50" />
                {height > 0 && (
                  <rect
                    x="0"
                    y={100 - height}
                    width="10"
                    height={height}
                    rx="1.5"
                    className={bar.highlight ? "fill-brand-600" : "fill-brand-300"}
                  />
                )}
              </svg>
              <span
                aria-hidden="true"
                className={`truncate text-xs ${bar.highlight ? "font-semibold text-ink" : "text-ink-muted"}`}
              >
                {bar.label}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
