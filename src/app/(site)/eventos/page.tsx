import { Suspense } from "react";
import type { Metadata } from "next";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { EVENTS_TEXT } from "@/features/site/domain/events-content";
import { EventsList, EventsNotice, EventsPage } from "@/features/site/ui/events/events-page";

const title = "Eventos · Somos Deploy";
const description = "Charlas y encuentros de otros, de tecnología, recursos humanos y más, que junta Somos Deploy.";
export const metadata: Metadata = { title, description, openGraph: { title, description } };

async function Events() {
  return <EventsList events={await publicEvents()} />;
}

/** Public: no account needed. Only the list waits for the database. */
export default function Page() {
  return (
    <EventsPage>
      <Suspense fallback={<EventsNotice>{EVENTS_TEXT.loading}</EventsNotice>}>
        <Events />
      </Suspense>
    </EventsPage>
  );
}
