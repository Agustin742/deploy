import styles from "./events.module.css";

/** Texts one under the other behind a slot; `--chosen` moves them. */
export function Reel({ items }: { items: readonly string[] }) {
  return (
    <div className={styles.reel}>
      <div>
        {items.map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </div>
    </div>
  );
}
