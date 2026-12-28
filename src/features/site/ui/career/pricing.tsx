"use client";

import { useState } from "react";
import { paidHere, priceGroups, PRICING, type Emphasis, type PriceOption } from "../../domain/pricing-content";
import { CountryPicker, useCountry } from "../shell/country";
import { PaymentDialog, type BuyPlan } from "./payment-dialog";
import styles from "./pricing.module.css";

export function Emphasized({ before, strong, after }: Emphasis) {
  return (
    <>
      {before}
      <b>{strong}</b>
      {after}
    </>
  );
}

/** Prices of /empleo: first who the person is, then two options. What each one gives is read before paying. */
export function Pricing({ buy }: { buy: BuyPlan }) {
  const country = useCountry();
  const groups = priceGroups(country);
  const [chosen, setChosen] = useState(0);
  /** The option whose price is painted with the skin. */
  const [lit, setLit] = useState(0);
  const group = groups[chosen];
  const [open, setOpen] = useState<PriceOption | null>(null);

  return (
    <section id="precios" className={styles.pricing} data-group-tone={group.tone}>
      <h2 className="sr-only">{PRICING.title}</h2>
      <div className={styles.groups} role="group" aria-label={PRICING.title}>
        {groups.map((one, i) => (
          <button
            key={one.title}
            type="button"
            aria-pressed={i === chosen}
            onClick={() => {
              setChosen(i);
              setLit(0);
            }}
          >
            {one.title}
          </button>
        ))}
      </div>
      <CountryPicker className={styles.countries} />

      {group.options.map((option, i) => {
        const { price } = option.terms;
        return (
          <article key={option.title} data-lit={i === lit || undefined} onPointerEnter={() => setLit(i)} onFocus={() => setLit(i)}>
            <div>
              <h3>{option.title}</h3>
              <p className={styles.amount} data-text={price} aria-live="polite">
                {price}
              </p>
              <p className={styles.per}>
                {option.per ? (
                  <Emphasized {...option.per} />
                ) : (
                  <>
                    {PRICING.perSession} <s>{option.before}</s>
                  </>
                )}
              </p>
            </div>
            <div>
              <p className={styles.brief}>{option.brief}</p>
              <button type="button" className={styles.action} aria-label={`${PRICING.open}: ${option.title}`} onClick={() => setOpen(option)}>
                {PRICING.open}
              </button>
            </div>
          </article>
        );
      })}

      {open && <PaymentDialog option={open} abroad={!paidHere(country)} buy={buy} onClose={() => setOpen(null)} />}
    </section>
  );
}
