"use client";

import { type CSSProperties, type ReactNode } from "react";
import { CountryPicker, useCountry } from "./country";
import shell from "./site.module.css";
import styles from "./country-price.module.css";

export interface CountryPriceOption {
  country: string;
  amount: string;
  /** Line under the number. */
  note: ReactNode;
}

interface CountryPriceProps {
  id: string;
  /** What the price pays for; the country completes the sentence. */
  title: string;
  prices: readonly CountryPriceOption[];
  tone: "lime" | "coral";
  children: ReactNode;
}

/** One price at a time, in large: the person chooses the country and reads a single number. */
export function CountryPrice({ id, title, prices, tone, children }: CountryPriceProps) {
  const country = useCountry();
  const chosen = prices.find((price) => price.country === country) ?? prices[0];
  return (
    <section id={id} className={styles.price} data-accent={tone}>
      <h2 className={shell.kicker}>
        {title} {chosen.country}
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
        {chosen.note}
      </p>
      <CountryPicker className={styles.countries} />
      <div className={styles.terms}>{children}</div>
    </section>
  );
}
