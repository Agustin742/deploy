"use client";

import { useState, type ReactNode } from "react";
import { academyOptions, careerOptions, paidHere, PRICING, type Emphasis, type PriceOption } from "../../domain/pricing-content";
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

const OPTIONS = { career: careerOptions, academy: academyOptions };

interface PricingProps {
  id: string;
  title: string;
  /** The page they are for. */
  sells: keyof typeof OPTIONS;
  buy: BuyPlan;
  /** Text of the button that shows what an option gives and lets pay it. */
  open?: string;
  children?: ReactNode;
}

/** The two prices of a page. What each one gives is read before paying. */
export function Pricing({ id, title, sells, buy, open: openText = PRICING.open, children }: PricingProps) {
  const country = useCountry();
  /** The option whose price is painted with the skin. */
  const [lit, setLit] = useState(0);
  const [open, setOpen] = useState<PriceOption | null>(null);

  return (
    <section id={id} className={styles.pricing}>
      <h2 className={styles.title}>{title}</h2>
      <CountryPicker className={styles.countries} />

      {OPTIONS[sells](country).map((option, i) => {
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
              <button type="button" className={styles.action} aria-label={`${openText}: ${option.title}`} onClick={() => setOpen(option)}>
                {openText}
              </button>
            </div>
          </article>
        );
      })}
      {children}

      {open && <PaymentDialog option={open} abroad={!paidHere(country)} buy={buy} onClose={() => setOpen(null)} />}
    </section>
  );
}
