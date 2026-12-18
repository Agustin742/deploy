"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import shell from "./site.module.css";
import styles from "./country-price.module.css";

export interface CountryPriceOption {
  country: string;
  amount: string;
  /** Price before the discount, when there is one. */
  before?: string;
}

interface CountryPriceProps {
  id: string;
  /** What the price pays for; the country completes the sentence. */
  title: string;
  prices: readonly CountryPriceOption[];
  /** Line under the number. */
  note: (price: CountryPriceOption) => ReactNode;
  tone: "lime" | "coral";
  badge?: ReactNode;
  children: ReactNode;
}

/** One price at a time, in large: the person chooses the country and reads a single number. */
export function CountryPrice({ id, title, prices, note, tone, badge, children }: CountryPriceProps) {
  const [chosen, setChosen] = useState(prices[0]);
  return (
    <section id={id} className={styles.price} data-accent={tone}>
      <h2 className={shell.kicker}>
        {title} {chosen.country} {badge}
      </h2>
      {/* Remounted for each country, so the figures roll in again. */}
      <p key={chosen.country} className={styles.amount} aria-hidden="true">
        {[...chosen.amount].map((character, i) => (
          <span key={i} style={{ "--order": i } as CSSProperties}>
            {character}
          </span>
        ))}
      </p>
      <p className={styles.note} aria-live="polite">
        <span className="sr-only">
          {chosen.country}: {chosen.amount}.{" "}
        </span>
        {note(chosen)}
      </p>
      <div className={styles.countries} role="group" aria-label="Elegí tu país">
        {prices.map((price) => (
          <button
            key={price.country}
            type="button"
            aria-pressed={price.country === chosen.country}
            onClick={() => setChosen(price)}
          >
            {price.country}
          </button>
        ))}
      </div>
      <div className={styles.terms}>{children}</div>
    </section>
  );
}
