"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PRICES_PATH } from "@/features/payments/domain/paths";
import { SITE_CONTACT } from "../../domain/contact";
import { RETURN_ACTIONS, RETURN_CONFIRMING, RETURN_ENTER_FAILED, RETURN_TEXTS, returnMailed, type ReturnKind } from "../../domain/pricing-content";
import { Cta } from "../shell/sections";
import shell from "../shell/site.module.css";
import styles from "./return-page.module.css";

/** `to`: where to go, already signed in or to do it. `mailedTo`: a link was sent to that email. */
export type EnterResult = { to: string } | { mailedTo: string };

/** How often, and how many times, Mercado Pago is asked about a payment that does not show yet. */
const CHECK_MS = 3_000;
const CHECKS = 5;

export interface ReturnPageProps {
  kind: ReturnKind;
  /** The prices where the plan is sold, to try again. */
  pricesPath?: string;
  /** Asks Mercado Pago about the payment; false while it does not show as paid. */
  confirm: () => Promise<boolean>;
  enter: () => Promise<EnterResult>;
}

/** Where Mercado Pago sends the buyer back: one message and one thing to do. */
export function ReturnPage({ kind, pricesPath = PRICES_PATH, confirm, enter }: ReturnPageProps) {
  const isPaid = kind !== "refused" && kind !== "pending";
  const [status, setStatus] = useState<"confirming" | "confirmed" | "waiting">(isPaid ? "confirming" : "confirmed");
  const [entering, setEntering] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mailedTo, setMailedTo] = useState<string | null>(null);

  useEffect(() => {
    if (!isPaid) return;
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const check = async (remaining: number) => {
      const paid = await confirm().catch(() => false);
      if (left) return;
      if (paid) setStatus("confirmed");
      else if (remaining > 1) timer = setTimeout(() => void check(remaining - 1), CHECK_MS);
      else setStatus("waiting");
    };
    void check(CHECKS);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [isPaid, confirm]);

  const goIn = async () => {
    if (entering) return;
    setEntering(true);
    setFailed(false);
    try {
      const result = await enter();
      if ("to" in result) {
        // Stays busy until the browser leaves.
        window.location.assign(result.to);
        return;
      }
      setMailedTo(result.mailedTo);
    } catch {
      setFailed(true);
    }
    setEntering(false);
  };

  const { action, ...texts } = RETURN_TEXTS[status === "waiting" ? "pending" : kind];
  const { title, lead } = mailedTo ? returnMailed(mailedTo) : status === "confirming" ? RETURN_CONFIRMING : texts;
  return (
    <div className={shell.site} data-site>
      {/* Skin that does not move: nothing competes with the message. */}
      <div className={`${shell.skin} ${styles.skin}`} aria-hidden="true">
        <Image src="/site/skin-blue-tall.webp" alt="" fill sizes="100vw" priority />
      </div>
      <main className={styles.back}>
        <div role="status">
          <h1>{title}</h1>
          <p>{lead}</p>
        </div>
        {status === "confirming" || mailedTo ? null : action === "write" ? (
          <Cta link={SITE_CONTACT.plans}>{RETURN_ACTIONS.write}</Cta>
        ) : action === "enter" ? (
          <button type="button" className={shell.cta} disabled={entering} onClick={() => void goIn()}>
            {entering ? RETURN_ACTIONS.entering : RETURN_ACTIONS.enter}
          </button>
        ) : (
          <Link href={pricesPath} className={shell.cta}>
            {RETURN_ACTIONS.retry}
          </Link>
        )}
        {failed && <p role="alert">{RETURN_ENTER_FAILED}</p>}
      </main>
    </div>
  );
}
