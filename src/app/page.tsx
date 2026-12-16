import { Suspense } from "react";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { EventsBanner } from "@/features/events/ui/events-banner";
import { LandingPage } from "@/features/landing/ui/landing-page";

async function NextEvents() {
  return <EventsBanner events={(await publicEvents()) ?? []} />;
}

/** The landing is static; only the events banner waits for the database. */
export default function Home() {
  return (
    <LandingPage
      events={
        <Suspense fallback={null}>
          <NextEvents />
        </Suspense>
      }
    />
  );
}
