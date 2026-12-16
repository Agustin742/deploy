import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ADMIN_EVENTS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { eventsToday } from "@/features/events/domain/event";
import { listEvents } from "@/features/events/infrastructure/events-repository";
import { AttendEventsContainer } from "@/features/events/ui/attend-events-container";
import { OwnerEventsContainer } from "@/features/events/ui/owner-events-container";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Eventos · Deploy your Career" };

/** The owner loads the events; an admin sees them and says whether they go. */
async function EventsContent() {
  const staff = await requireStaffSession();
  if (!staff) notFound();
  if (staff.role === "owner") {
    const today = eventsToday();
    return <OwnerEventsContainer initial={await listEvents(getDb(), today)} today={today} />;
  }
  return (
    <div className="pt-6">
      <AttendEventsContainer
        heading={
          <div className="mb-5">
            <h1 className="text-2xl font-extrabold">Eventos</h1>
            <p className="mt-1 text-muted">Tocá &quot;Voy&quot; y sumate a la cuenta. Tu nombre no se muestra.</p>
          </div>
        }
      />
    </div>
  );
}

export default function AdminEventsPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminNav current={ADMIN_EVENTS_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <EventsContent />
        </Suspense>
      </div>
    </>
  );
}
