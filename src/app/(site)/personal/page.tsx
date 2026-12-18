import type { Metadata } from "next";
import { YOURSELF_HERO, YOURSELF_SERVICE_NAME } from "@/features/site/domain/yourself-content";
import { YourselfPage } from "@/features/site/ui/yourself/yourself-page";

const title = `${YOURSELF_SERVICE_NAME} · Somos Deploy`;
const description = YOURSELF_HERO.lead;
export const metadata: Metadata = { title, description, openGraph: { title, description } };

export default function Page() {
  return <YourselfPage />;
}
