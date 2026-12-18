import type { Metadata } from "next";
import { BUSINESS_HERO } from "@/features/site/domain/business-content";
import { BusinessPage } from "@/features/site/ui/business/business-page";

const title = "Deploy Your Business · Somos Deploy";
const description = BUSINESS_HERO.lead;
export const metadata: Metadata = { title, description, openGraph: { title, description } };

export default function Page() {
  return <BusinessPage />;
}
