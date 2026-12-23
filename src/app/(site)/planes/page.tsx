import type { Metadata } from "next";
import { openPurchase } from "@/features/payments/infrastructure/purchase-actions";
import { PLANS_HERO } from "@/features/site/domain/plans-content";
import { PlansPage } from "@/features/site/ui/plans/plans-page";

const title = "Planes · Somos Deploy";
const description = PLANS_HERO.lead;
export const metadata: Metadata = { title, description, openGraph: { title, description } };

export default function Page() {
  return <PlansPage buy={openPurchase} />;
}
