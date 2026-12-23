import type { Metadata } from "next";
import { openPurchase } from "@/features/payments/infrastructure/purchase-actions";
import { CAREER_HERO, CAREER_SERVICE_NAME } from "@/features/site/domain/career-content";
import { CareerPage } from "@/features/site/ui/career/career-page";

const title = `${CAREER_SERVICE_NAME} · Somos Deploy`;
const description = CAREER_HERO.lead;
export const metadata: Metadata = { title, description, openGraph: { title, description } };

export default function Page() {
  return <CareerPage buy={openPurchase} />;
}
