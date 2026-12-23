import Link from "next/link";
import { PLANS_CLOSING, PLANS_HERO } from "../../domain/plans-content";
import { SitePage } from "../shell/site-page";
import shell from "../shell/site.module.css";
import { PlanPicker, type BuyPlan } from "./plan-picker";
import styles from "./plans.module.css";
import { StillSkin } from "./still-skin";

/** /planes: what the platform costs without our sessions, and the way to pay it. */
export function PlansPage({ buy }: { buy: BuyPlan }) {
  return (
    <SitePage
      sections={[]}
      pricesHref="#planes"
      appLink
      headerShade="solid"
      motion={<StillSkin />}
      closing={
        <>
          <h2>{PLANS_CLOSING.title}</h2>
          <p>{PLANS_CLOSING.lead}</p>
          <Link href="/empleo" className={shell.cta}>
            {PLANS_CLOSING.action}
          </Link>
        </>
      }
    >
      <section className={styles.hero}>
        <h1>{PLANS_HERO.title}</h1>
        <p>{PLANS_HERO.lead}</p>
      </section>
      <PlanPicker buy={buy} />
    </SitePage>
  );
}
