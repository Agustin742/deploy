/** Small count next to a tab label; screen readers hear "(N pendientes)" as part of the name. */
export function TabBadge({ count, part = "both" }: { count?: number; part?: "both" | "dot" | "label" }) {
  if (!count) return null;
  const label = <span className="sr-only">{` (${count} ${count === 1 ? "pendiente" : "pendientes"})`}</span>;
  if (part === "label") return label;
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-grid min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.6875rem] font-bold leading-[1.125rem] text-bg"
      >
        {count}
      </span>
      {part === "both" ? label : null}
    </>
  );
}
