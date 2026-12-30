import { Suspense } from "react";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { EVENTS_TEXT } from "@/features/site/domain/events-content";
import { pageMetadata } from "@/features/site/domain/seo";
import { EventsList, EventsNotice, EventsPage } from "@/features/site/ui/events/events-page";

export const metadata = pageMetadata("/eventos");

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
