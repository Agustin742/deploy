import type { Metadata } from "next";
import { openPurchase } from "@/features/payments/infrastructure/purchase-actions";
import { ACADEMY_HERO } from "@/features/site/domain/academy-content";
import { ACADEMY } from "@/features/site/domain/services";
import { AcademyPage } from "@/features/site/ui/academy/academy-page";

const title = `${ACADEMY.name} · Somos Deploy`;
const description = ACADEMY_HERO.lead;
export const metadata: Metadata = { title, description, openGraph: { title, description } };

export default function Page() {
  return <AcademyPage buy={openPurchase} />;
}
