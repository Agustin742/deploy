"use client";

import { useState } from "react";
import { PRICE_GROUPS, PRICING, SESSION_COUNTRIES, type Emphasis, type PriceOption } from "../../domain/pricing-content";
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
  const [group, setGroup] = useState(PRICE_GROUPS[0]);
  /** The option whose price is painted with the skin. */
  const [lit, setLit] = useState(0);
  const [country, setCountry] = useState(SESSION_COUNTRIES[0]);
  const [open, setOpen] = useState<PriceOption | null>(null);
  const isSession = (option: PriceOption) => option.terms.planId === "session";

  return (
    <section id="precios" className={styles.pricing} data-group-tone={group.tone}>
      <h2 className="sr-only">{PRICING.title}</h2>
      <div className={styles.groups} role="group" aria-label={PRICING.title}>
        {PRICE_GROUPS.map((one) => (
          <button
            key={one.title}
            type="button"
            aria-pressed={one === group}
            onClick={() => {
              setGroup(one);
              setLit(0);
            }}
          >
            {one.title}
          </button>
        ))}
      </div>

      {group.options.map((option, i) => {
        const price = isSession(option) ? country.price : option.terms.price;
        return (
          <article key={option.title} data-lit={i === lit || undefined} onPointerEnter={() => setLit(i)} onFocus={() => setLit(i)}>
            <div>
              <h3>{option.title}</h3>
              <p className={styles.amount} data-text={price} aria-live={isSession(option) ? "polite" : undefined}>
                {price}
              </p>
              <p className={styles.per}>
                {option.per ? (
                  <Emphasized {...option.per} />
                ) : (
                  <>
                    {PRICING.perSession} <s>{country.before}</s>
                  </>
                )}
              </p>
              {isSession(option) && (
                <div className={styles.countries} role="group" aria-label={PRICING.countries}>
                  {SESSION_COUNTRIES.map((one) => (
                    <button key={one.country} type="button" aria-pressed={one === country} onClick={() => setCountry(one)}>
                      <span>{one.country}</span>
                    </button>
                  ))}
                </div>
              )}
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

      {open && <PaymentDialog option={open} country={isSession(open) ? country : null} buy={buy} onClose={() => setOpen(null)} />}
    </section>
  );
}
