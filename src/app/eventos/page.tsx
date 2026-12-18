import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { publicEvents } from "@/features/events/infrastructure/public-events";
import { PublicEventsView } from "@/features/events/ui/public-events-view";
import { PageHeader } from "@/shared/ui/page-header";
import { buttonClass } from "@/shared/ui/styles";
import "@/features/events/ui/events-page.css";

const title = "Próximos eventos · Deploy your Career";
const description = "Charlas y encuentros de tecnología a los que va la comunidad de Somos Deploy.";
export const metadata: Metadata = { title, description, openGraph: { title, description } };

async function Events() {
  return <PublicEventsView events={await publicEvents()} />;
}

/** Public: no account needed. `events-page` gives it its own buttons. */
export default function EventsPage() {
  return (
    <div className="events-page min-h-screen">
      <PageHeader href="/" label="Deploy your Career, inicio">
        <Link href={APP_PATH} className={buttonClass()}>
          Ingresar
        </Link>
      </PageHeader>
      <main className="mx-auto max-w-[1180px] px-4 pt-14">
        <h1 className="text-[clamp(2.375rem,6vw,4rem)] font-extrabold leading-none tracking-[-0.035em]">Próximos eventos</h1>
        <Suspense fallback={<p className="mt-4 min-h-[60vh] text-muted">Cargando…</p>}>
          <Events />
        </Suspense>
      </main>
    </div>
  );
}
