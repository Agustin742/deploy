import { chartScale } from "@/shared/lib/chart-scale";

/** Height in px of the plotting area. */
const PLOT_PX = 168;

/**
 * Bar chart of whole-number counts with a whole-number axis. The bar at `currentIndex` is solid, the others are tinted.
 * `labels` name each bar for screen readers and tooltips; `shortLabels` go under the bars.
 */
export function CountChart({
  title,
  counts,
  labels,
  shortLabels,
  currentIndex,
}: {
  title: string;
  counts: number[];
  labels: readonly string[];
  shortLabels: readonly string[];
  currentIndex: number;
}) {
  const { top, ticks } = chartScale(Math.max(1, ...counts));
  const summaryText = counts.map((n, i) => `${labels[i]}: ${n}`).join(", ");

  return (
    <figure className="m-0">
      <div role="img" aria-label={`${title}. ${summaryText}.`}>
        <div className="relative h-[200px]" aria-hidden="true">
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute inset-x-0 border-t border-dashed border-line"
              style={{ bottom: `${(t / top) * PLOT_PX}px` }}
            >
              <span className="absolute -top-2.5 left-0 bg-surface pr-1 font-mono text-caption text-muted">
                {t}
              </span>
            </div>
          ))}
          <div className="absolute inset-x-0 bottom-0 flex h-full items-end gap-1.5 pl-7 sm:gap-2.5">
            {counts.map((n, i) => {
              const current = i === currentIndex;
              return (
                <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${labels[i]}: ${n}`}>
                  {n ? (
                    <em className={`mb-1 font-mono text-caption not-italic ${current ? "font-semibold text-ink" : "text-muted"}`}>
                      {n}
                    </em>
                  ) : null}
                  <i
                    className={`block w-full max-w-9 rounded-t ${current ? "bg-accent" : "bg-accent/45"}`}
                    style={{ height: n ? `${Math.max(4, (n / top) * PLOT_PX)}px` : "2px" }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-1.5 flex gap-1.5 pl-7 sm:gap-2.5" aria-hidden="true">
          {shortLabels.map((label, i) => (
            <span
              key={i}
              className={`flex-1 text-center text-caption ${i === currentIndex ? "font-semibold text-ink" : "text-muted"}`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
