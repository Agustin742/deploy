import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { PRICES_PATH } from "@/features/payments/domain/paths";
import { SITE_CONTACT } from "../../domain/contact";
import { RETURN_ACTIONS, RETURN_TEXTS, type ReturnKind } from "../../domain/pricing-content";
import { Cta } from "../shell/sections";
import shell from "../shell/site.module.css";
import styles from "./return-page.module.css";

/** Where Mercado Pago sends the buyer back: one message and one thing to do. */
export function ReturnPage({ kind }: { kind: ReturnKind }) {
  const { title, lead, action } = RETURN_TEXTS[kind];
  return (
    <div className={shell.site} data-site>
      {/* Skin that does not move: nothing competes with the message. */}
      <div className={`${shell.skin} ${styles.skin}`} aria-hidden="true">
        <Image src="/site/skin-blue-tall.webp" alt="" fill sizes="100vw" priority />
      </div>
      <main className={styles.back}>
        <h1>{title}</h1>
        <p>{lead}</p>
        {action === "write" ? (
          <Cta link={SITE_CONTACT.plans}>{RETURN_ACTIONS.write}</Cta>
        ) : (
          <Link href={action === "enter" ? APP_PATH : PRICES_PATH} className={shell.cta}>
            {RETURN_ACTIONS[action]}
          </Link>
        )}
      </main>
    </div>
  );
}
