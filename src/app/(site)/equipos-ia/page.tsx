import type { Metadata } from "next";
import { TEAM_HERO } from "@/features/site/domain/team-content";
import { TeamPage } from "@/features/site/ui/team/team-page";

const title = "Deploy Your Team · Somos Deploy";
const description = TEAM_HERO.lead;
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
};

export default function Page() {
  return <TeamPage />;
}
