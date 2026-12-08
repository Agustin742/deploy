import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTabs, AGENDA_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { liveDeps } from "@/features/scheduling/application/booking-deps";
import { listForStaff, type StaffAgenda } from "@/features/scheduling/application/booking-service";
import { emptyAvailability, validateAvailability } from "@/features/scheduling/domain/availability";
import { findConnectionStatus } from "@/features/scheduling/infrastructure/calendar-connection-repository";
import { readSettings } from "@/features/scheduling/infrastructure/settings-repository";
import { AvailabilityFormContainer } from "@/features/scheduling/ui/availability-form-container";
import { ConnectionRow } from "@/features/scheduling/ui/connection-row";
import { SessionsContainer } from "@/features/scheduling/ui/sessions-container";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Agenda · Deploy your Career" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function AgendaContent({ searchParams }: { searchParams: SearchParams }) {
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const db = getDb();
  const userId = staff.session.user.id;
  const { calendar } = await searchParams;

  const [status, stored] = await Promise.all([findConnectionStatus(db, userId), readSettings(db, userId)]);
  const parsed = validateAvailability(stored);
  const availability = typeof parsed === "string" ? emptyAvailability() : parsed;

  let agenda: StaffAgenda | null = null;
  try {
    agenda = await listForStaff(liveDeps(), { kind: "staff", userId, email: staff.session.user.email, role: staff.role });
  } catch (error) {
    console.error("Loading the agenda failed", error);
  }
  const names = new Map(agenda?.sessions.map((s) => [s.recruiter.id, s.recruiter.name || s.recruiter.email]));

  return (
    <>
      <ConnectionRow status={status ? { googleEmail: status.googleEmail } : null} outcome={typeof calendar === "string" ? calendar : null} />
      {agenda ? (
        <SessionsContainer
          sessions={agenda.sessions}
          showRecruiter={staff.role === "owner"}
          timeZone={availability.timezone}
          disconnectedNames={agenda.disconnected.map((id) => names.get(id) ?? id)}
        />
      ) : (
        <p role="alert" className="mb-4 text-small text-muted">
          No pudimos cargar las próximas sesiones. Recargá la página en un momento.
        </p>
      )}
      <AvailabilityFormContainer initial={availability} />
    </>
  );
}

export default function AgendaPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminTabs current={AGENDA_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <AgendaContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
