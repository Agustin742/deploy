import { Suspense } from "react";
import type { Metadata } from "next";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { HOME_STATEMENT } from "@/features/site/domain/home-content";
import { EventsBand } from "@/features/site/ui/events/events-band";
import { HomePage } from "@/features/site/ui/home/home-page";

const title = "Somos Deploy";
export const metadata: Metadata = {
  title,
  description: HOME_STATEMENT.lead,
  openGraph: { title, description: HOME_STATEMENT.lead },
};

async function NextEvents() {
  return <EventsBand events={(await publicEvents()) ?? []} />;
}

/** The home is static; only the events wait for the database. */
export default function Page() {
  return (
    <HomePage
      events={
        <Suspense fallback={null}>
          <NextEvents />
        </Suspense>
      }
    />
  );
}
