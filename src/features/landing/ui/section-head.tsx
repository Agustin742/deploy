import type { ReactNode } from "react";

/**
 * The one section opening used across the landing: mono label, large display title, optional lead.
 * Every section starts the same way so the page reads as a single system.
 */
export function SectionHead({
  label,
  title,
  children,
  as: Heading = "h2",
}: {
  label: string;
  title: string;
  children?: ReactNode;
  as?: "h2" | "h3";
}) {
  return (
    <div className="lp-reveal">
      <span aria-hidden="true" className="lp-label">
        {label}
      </span>
      <Heading className="lp-title-xl mt-4">{title}</Heading>
      {children ? <p className="lp-lead mt-6">{children}</p> : null}
    </div>
  );
}
