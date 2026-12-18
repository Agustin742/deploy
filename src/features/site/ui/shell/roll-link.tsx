import Link from "next/link";
import styles from "./site.module.css";

/** Link whose text rolls up on hover. `section` links point inside the page and leave the menu on phones. */
export function RollLink({ href, label, section = false }: { href: string; label: string; section?: boolean }) {
  const props = { className: styles.roll, "data-label": label, "data-section": section || undefined };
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
