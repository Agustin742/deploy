import { Suspense } from "react";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { homeStructuredData, pageMetadata } from "@/features/site/domain/seo";
import { EventsBand } from "@/features/site/ui/events/events-band";
import { HomePage } from "@/features/site/ui/home/home-page";
import { StructuredData } from "@/features/site/ui/shell/structured-data";

export const metadata = pageMetadata("/");

async function NextEvents() {
  return <EventsBand events={(await publicEvents()) ?? []} />;
}

/** The home is static; only the events wait for the database. */
export default function Page() {
  return (
    <>
      <StructuredData data={homeStructuredData()} />
      <HomePage
        events={
          <Suspense fallback={null}>
            <NextEvents />
          </Suspense>
        }
      />
    </>
  );
}
