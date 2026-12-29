import type { PersonFact } from "../../domain/people";
import styles from "./person-facts.module.css";

/** Facts about a person, each one inside a dark spot over the skin. */
export function PersonFacts({ facts }: { facts: readonly PersonFact[] }) {
  return (
    <ul className={styles.facts}>
      {facts.map(({ value, label }) => (
        <li key={value}>
          <strong>{value}</strong>
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}
