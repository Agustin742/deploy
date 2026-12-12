import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AGENDA_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { normalizeEmail } from "@/features/access/domain/email";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { computeOverview } from "@/features/admin-metrics/domain/overview";
import { filterByMentor } from "@/features/admin-metrics/domain/team";
import { readOverviewInput } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { liveDeps } from "@/features/scheduling/application/booking-deps";
import { listForStaff, type StaffAgenda } from "@/features/scheduling/application/booking-service";
import { emptyAvailability, validateAvailability } from "@/features/scheduling/domain/availability";
import { calendarWeeks } from "@/features/scheduling/domain/calendar-days";
import { suggestSessions, type SessionSuggestion } from "@/features/scheduling/domain/session-suggestions";
import { lastSessionByMember } from "@/features/scheduling/infrastructure/appointments-repository";
import { findConnectionStatus } from "@/features/scheduling/infrastructure/calendar-connection-repository";
import { readSettings } from "@/features/scheduling/infrastructure/settings-repository";
import { AgendaCalendar } from "@/features/scheduling/ui/agenda-calendar";
import { AvailabilityFormContainer } from "@/features/scheduling/ui/availability-form-container";
import { OfferSessionList } from "@/features/scheduling/ui/offer-session-list";
import { ConnectionRow } from "@/features/scheduling/ui/connection-row";
import { RequestsContainer } from "@/features/scheduling/ui/requests-container";
import { SessionsContainer } from "@/features/scheduling/ui/sessions-container";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Agenda · Deploy your Career" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Members this recruiter could offer a session to: an admin's own members, or the owner pool
 * (members without a mentor) for an owner.
 */
async function suggestionsFor(
  db: Database,
  staff: { email: string; role: "owner" | "admin" },
  upcomingMemberIds: ReadonlySet<string>,
  now: Date,
): Promise<SessionSuggestion[]> {
  const owners = readOwnerEmails();
  const input = await readOverviewInput(db, staff.role === "admin" ? { owners, mentorEmail: normalizeEmail(staff.email) } : { owners });
  const members = computeOverview(staff.role === "admin" ? input : { ...input, members: filterByMentor(input.members, "owner") }, now).members;
  const last = await lastSessionByMember(db, members.map((m) => m.id), now);
  return suggestSessions(members, upcomingMemberIds, last, now);
}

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

  const now = new Date();
  let agenda: StaffAgenda | null = null;
  try {
    agenda = await listForStaff(liveDeps(), { kind: "staff", userId, email: staff.session.user.email, role: staff.role });
  } catch (error) {
    console.error("Loading the agenda failed", error);
  }
  const sessions = agenda?.sessions ?? [];
  const names = new Map(sessions.map((s) => [s.recruiter.id, s.recruiter.name || s.recruiter.email]));
  const suggestions = await suggestionsFor(db, { email: staff.session.user.email, role: staff.role }, new Set(sessions.map((s) => s.member.id)), now);
  const showRecruiter = staff.role === "owner";

  return (
    <>
      <ConnectionRow status={status ? { googleEmail: status.googleEmail } : null} outcome={typeof calendar === "string" ? calendar : null} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <AgendaCalendar
          weeks={calendarWeeks(now, availability.timezone)}
          sessions={sessions}
          weekly={availability.weekly}
          timeZone={availability.timezone}
          showRecruiter={showRecruiter}
        />
        <div className="flex flex-col gap-4">
          {agenda ? <RequestsContainer requests={agenda.requests} showRecruiter={showRecruiter} timeZone={availability.timezone} /> : null}
          {agenda ? (
            <SessionsContainer
              sessions={sessions}
              showRecruiter={showRecruiter}
              timeZone={availability.timezone}
              nowIso={now.toISOString()}
              disconnectedNames={agenda.disconnected.map((id) => names.get(id) ?? id)}
            />
          ) : (
            <p role="alert" className="m-0 rounded-card border border-line bg-surface px-4 py-3 text-small text-muted">
              No pudimos cargar las próximas sesiones. Recargá la página en un momento.
            </p>
          )}
          <OfferSessionList suggestions={suggestions} />
          <AvailabilityFormContainer initial={availability} />
        </div>
      </div>
    </>
  );
}

export default function AgendaPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={AGENDA_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <AgendaContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
