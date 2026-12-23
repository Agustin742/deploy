"use client";

import { useId, useState, type FormEvent } from "react";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseError } from "@/features/payments/domain/purchase-result";
import { PLANS_FORM, PURCHASE_ERRORS } from "../../domain/plans-content";
import { SITE_CONTACT } from "../../domain/contact";
import type { BuyPlan } from "./plan-picker";
import styles from "./plans.module.css";

/** Asks for the emails and leaves for Mercado Pago. Only a subscription needs the email of the account that pays. */
export function PlanForm({ planId, buy }: { planId: PlanId; buy: BuyPlan }) {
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
  const field = (invalid: boolean, hintId?: string) => ({
    type: "email",
    required: true,
    maxLength: 255,
    "aria-invalid": invalid || undefined,
    "aria-describedby": [invalid && errorId, hintId].filter(Boolean).join(" ") || undefined,
  });

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>
        {PLANS_FORM.email}
        <input {...field(error === "invalid_email")} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {asksPayer && (
        <div>
          <label>
            {PLANS_FORM.payerEmail}
            <input
              {...field(error === "invalid_payer_email", `${id}-hint`)}
              autoComplete="email"
              value={payerEmail}
              onChange={(e) => setPayerEmail(e.target.value)}
            />
          </label>
          <p id={`${id}-hint`}>{PLANS_FORM.payerHint}</p>
        </div>
      )}
      <div role="alert" id={errorId} className={styles.error}>
        {error && (
          <p>
            {PURCHASE_ERRORS[error].text} {PURCHASE_ERRORS[error].help && <a {...SITE_CONTACT.plans}>{PLANS_FORM.help}</a>}
          </p>
        )}
      </div>
      <button type="submit" aria-disabled={busy}>
        {busy ? PLANS_FORM.submitting : PLANS_FORM.submit}
      </button>
      <p>{PLANS_FORM.note}</p>
    </form>
  );
}
