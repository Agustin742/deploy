"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseError, PurchaseResult } from "@/features/payments/domain/purchase-result";
import { SITE_CONTACT } from "../../domain/contact";
import { PAYMENT, PURCHASE_ERRORS, type PriceOption, type SessionCountry } from "../../domain/pricing-content";
import { Emphasized } from "./pricing";
import styles from "./payment-dialog.module.css";

export type BuyPlan = (buyer: { planId: PlanId; email: string; payerEmail: string }) => Promise<PurchaseResult>;

interface PaymentDialogProps {
  option: PriceOption;
  /** Country chosen for the sessions, or null for the plans in pesos. */
  country: SessionCountry | null;
  buy: BuyPlan;
  onClose: () => void;
}

/** The day the free time of a plan ends, when the first charge is made. */
function firstCharge(planId: PlanId): string {
  const day = new Date();
  const trial = PLANS[planId].trial;
  if (trial?.unit === "days") day.setDate(day.getDate() + trial.frequency);
  if (trial?.unit === "months") day.setMonth(day.getMonth() + trial.frequency);
  return day.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
}

function Marked({ items, has }: { items: readonly string[]; has: boolean }) {
  return (
    <ul data-has={has}>
      {items.map((item) => (
        <li key={item}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={has ? "M5 12.5l4.5 4.5L19 7.5" : "M7 7l10 10M17 7L7 17"} />
          </svg>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Before any payment: on one side everything the plan gives and does not give, on the other the charge. */
export function PaymentDialog({ option, country, buy, onClose }: PaymentDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [terms, setTerms] = useState(option.terms);
  const { strong, before, after } = terms.when(firstCharge(terms.planId));

  useEffect(() => {
    const element = dialog.current;
    // jsdom has no showModal.
    if (element?.showModal) element.showModal();
    else element?.setAttribute("open", "");
    // The reading starts at the title, not on the close button.
    title.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={`${id}-title`} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className={styles.close} aria-label={PAYMENT.close} onClick={onClose}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 4l12 12M16 4L4 16" />
        </svg>
      </button>
      <div className={styles.sheet}>
        <div className={styles.info}>
          <h3 id={`${id}-title`} ref={title} tabIndex={-1}>
            {option.title}
          </h3>
          <h4>{PAYMENT.gives}</h4>
          <Marked items={option.gives} has />
          <h4>{PAYMENT.lacks}</h4>
          <Marked items={option.lacks} has={false} />
        </div>
        <div className={styles.pay}>
          {option.yearly && (
            <div className={styles.periods} role="group" aria-label={PAYMENT.period}>
              {[option.terms, option.yearly].map((one, i) => (
                <button key={one.planId} type="button" aria-pressed={one === terms} onClick={() => setTerms(one)}>
                  {i === 0 ? PAYMENT.monthly : PAYMENT.yearly}
                </button>
              ))}
            </div>
          )}
          <p className={styles.total}>{country?.price ?? terms.price}</p>
          <p>
            <Emphasized before={before} strong={strong} after={after} />
          </p>
          <hr />
          {country && !country.paidHere ? (
            <>
              <p>{PAYMENT.abroad}</p>
              <a {...SITE_CONTACT.plans} className={styles.submit}>
                {PAYMENT.write}
              </a>
            </>
          ) : (
            <PaymentForm planId={terms.planId} action={terms.action} buy={buy} />
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Asks for the emails and leaves for Mercado Pago. Only a subscription needs the email of the account that pays. */
function PaymentForm({ planId, action, buy }: { planId: PlanId; action: string; buy: BuyPlan }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PurchaseError | null>(null);
  const asksPayer = PLANS[planId].charge === "monthly";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await buy({ planId, email, payerEmail: asksPayer ? payerEmail : email });
      if (result.ok) {
        // Stays busy: the browser is leaving.
        window.location.assign(result.url);
        return;
      }
      setError(result.error);
    } catch {
      setError("failed");
    }
    setBusy(false);
  };

  const errorId = `${id}-error`;
  const field = (name: string, invalid: boolean) => ({
    id: `${id}-${name}`,
    type: "email",
    required: true,
    maxLength: 255,
    autoComplete: "email",
    "aria-invalid": invalid || undefined,
    "aria-describedby": `${id}-${name}-hint${invalid ? ` ${errorId}` : ""}`,
  });

  return (
    <form onSubmit={submit}>
      <div>
        <label htmlFor={`${id}-email`}>{PAYMENT.email}</label>
        <input {...field("email", error === "invalid_email")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <small id={`${id}-email-hint`}>{PAYMENT.emailHint}</small>
      </div>
      {asksPayer && (
        <div>
          <label htmlFor={`${id}-payer`}>{PAYMENT.payerEmail}</label>
          <input {...field("payer", error === "invalid_payer_email")} value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} />
          <small id={`${id}-payer-hint`}>{PAYMENT.payerHint}</small>
        </div>
      )}
      <div role="alert" id={errorId} className={styles.error}>
        {error && (
          <p>
            {PURCHASE_ERRORS[error].text} {PURCHASE_ERRORS[error].help && <a {...SITE_CONTACT.plans}>{PAYMENT.write}</a>}
          </p>
        )}
      </div>
      <button type="submit" className={styles.submit} aria-disabled={busy}>
        {busy ? PAYMENT.submitting : action}
      </button>
      <small>{PAYMENT.note}</small>
    </form>
  );
}
