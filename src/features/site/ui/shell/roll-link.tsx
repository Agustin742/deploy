import Link from "next/link";
import styles from "./site.module.css";

/** Link whose text rolls up on hover. `section` links point inside the page and are the first to leave a narrow menu. */
export function RollLink({ href, label, section = false, current }: { href: string; label: string; section?: boolean; current?: "page" }) {
  const props = { className: styles.roll, "data-label": label, "data-section": section || undefined, "aria-current": current };
  const text = <span>{label}</span>;
  return href.startsWith("#") ? (
    <a href={href} {...props}>
      {text}
    </a>
  ) : (
    <Link href={href} {...props}>
      {text}
    </Link>
  );
}
