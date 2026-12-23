"use client";

import { useState, type MouseEvent } from "react";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseResult } from "@/features/payments/domain/purchase-result";
import { pesos, PLAN_OPTIONS, type PlanOption } from "../../domain/plans-content";
import { PlanForm } from "./plan-form";
import styles from "./plans.module.css";

export type BuyPlan = (buyer: { planId: PlanId; email: string; payerEmail: string }) => Promise<PurchaseResult>;

/** As long as the bands take to open and close (see `.panel`). */
const OPENING_MS = 700;
/** Height of the fixed menu. */
const MENU_HEIGHT = 74;

/** The band above closes while this one opens: without this, the chosen one would leave the screen. */
function bringToTop(band: HTMLElement) {
  const from = band.getBoundingClientRect().top;
  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  const step = (now: number) => {
    const done = reduced ? 1 : Math.min(1, Math.max(0, now - start) / OPENING_MS);
    const wanted = MENU_HEIGHT + (from - MENU_HEIGHT) * (1 - done) ** 4;
    window.scrollBy({ top: band.getBoundingClientRect().top - wanted, behavior: "instant" });
    if (done < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Three bands; the chosen one fills with its colour and shows the price and the form. */
export function PlanPicker({ buy }: { buy: BuyPlan }) {
  const [openId, setOpenId] = useState(PLAN_OPTIONS[0].id);
  return (
    <div id="planes" className={styles.plans}>
      {PLAN_OPTIONS.map((option) => (
        <PlanBand key={option.id} option={option} open={option.id === openId} onOpen={() => setOpenId(option.id)} buy={buy} />
      ))}
    </div>
  );
}

function PlanBand({ option, open, onOpen, buy }: { option: PlanOption; open: boolean; onOpen: () => void; buy: BuyPlan }) {
  const { id, title, tone, summary, detail, prices } = option;
  const [price, setPrice] = useState(prices[0]);
  const panelId = `${id}-panel`;
  const choose = (event: MouseEvent<HTMLButtonElement>) => {
    if (open) return;
    onOpen();
    const band = event.currentTarget.closest("section");
    if (band) bringToTop(band);
  };
  return (
    <section className={styles.band} data-tone={tone} data-open={open || undefined}>
      <h2>
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={choose}>
          <span>{title}</span>
          <small>{summary}</small>
        </button>
      </h2>
      <div id={panelId} className={styles.panel} inert={!open}>
        <div className={styles.inside}>
          <div className={styles.offer}>
            <p className={styles.amount}>
              {pesos(PLANS[price.planId].amount)} <small>{price.per}</small>
            </p>
            {prices.length > 1 && (
              <div className={styles.choices} role="group" aria-label="Cómo querés pagar">
                {prices.map((choice) => (
                  <button key={choice.planId} type="button" aria-pressed={choice === price} onClick={() => setPrice(choice)}>
                    {choice.label}
                  </button>
                ))}
              </div>
            )}
            <p className={styles.terms}>{price.terms}</p>
            <p>{detail}</p>
          </div>
          <PlanForm planId={price.planId} buy={buy} />
        </div>
      </div>
    </section>
  );
}
