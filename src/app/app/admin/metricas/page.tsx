import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { computeOverview, type Overview } from "@/features/admin-metrics/domain/overview";
import { filterByMentor, computeTeam, parseMentorFilter } from "@/features/admin-metrics/domain/team";
import { readAdminRows, readOverviewInput } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { normalizeEmail } from "@/features/access/domain/email";
import { METRICS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { MetricsOverviewView, parseRosterFilter } from "@/features/admin-metrics/ui/metrics-overview-view";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { computeReachOut } from "@/features/follow-up/domain/reach-out";
import { lastContactByMember, lastHelpByMember } from "@/features/follow-up/infrastructure/notes-repository";
import { ReachOutPanel } from "@/features/follow-up/ui/reach-out-panel";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Métricas · Deploy your Career" };

/** The "Para contactar" list for the members this overview shows. */
async function reachOutFor(db: Database, overview: Overview, now: Date) {
  const ids = overview.members.map((m) => m.id);
  const [contacts, helps] = await Promise.all([lastContactByMember(db, ids), lastHelpByMember(db, ids)]);
  return <ReachOutPanel entries={computeReachOut(overview.members, contacts, now, helps)} />;
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function MetricsContent({ searchParams }: { searchParams: SearchParams }) {
  // Owners see everyone, admins only their own members; anyone else gets the not-found UI.
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const db = getDb();
  const owners = readOwnerEmails();
  const now = new Date();
  const params = await searchParams;
  const filter = parseRosterFilter(params.ver);

  if (staff.role === "admin") {
    const input = await readOverviewInput(db, { owners, mentorEmail: normalizeEmail(staff.session.user.email) });
    const overview = computeOverview(input, now);
    return <MetricsOverviewView overview={overview} filter={filter} reachOut={await reachOutFor(db, overview, now)} />;
  }

  const [input, admins] = await Promise.all([readOverviewInput(db, { owners }), readAdminRows(db)]);
  const team = computeTeam(admins, computeOverview(input, now).members, input.events, now);
  const mentor = parseMentorFilter(params.mentor, admins.map((a) => a.email));
  // Pending invites are not split by mentor in the overview, so a filtered view leaves them out.
  const shown = mentor === "todos" ? input : { ...input, members: filterByMentor(input.members, mentor), invitedPending: 0 };
  const overview = computeOverview(shown, now);
  return (
    <MetricsOverviewView overview={overview} filter={filter} team={{ ...team, mentor }} reachOut={await reachOutFor(db, overview, now)} />
  );
}

export default function MetricsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={METRICS_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <MetricsContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
