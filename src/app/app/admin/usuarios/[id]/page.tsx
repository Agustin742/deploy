import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { computeUserDetail } from "@/features/admin-metrics/domain/user-detail";
import { readMemberData, scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { METRICS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { MemberDetailView } from "@/features/admin-metrics/ui/member-detail-view";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { normalizeEmail } from "@/features/access/domain/email";
import { notesFor } from "@/features/follow-up/infrastructure/notes-view";
import { MemberNotesContainer } from "@/features/follow-up/ui/member-notes-container";
import { listTasks } from "@/features/member-tasks/infrastructure/tasks-repository";
import { StaffTasksContainer } from "@/features/member-tasks/ui/staff-tasks-container";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Usuario · Deploy your Career" };

/**
 * Owners see every member, admins only their own. The member's whole state is read here to compute counts; only `UserDetail` (counts and
 * categories) and the member's name and email reach the page.
 */
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function MemberContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const { id } = await params;
  // Coming from "Darle una tarea" on the Tareas list opens the new-task form at once.
  const startNew = (await searchParams)["nueva-tarea"] === "1";
  const actor = { email: normalizeEmail(staff.session.user.email), role: staff.role };
  const db = getDb();
  const data = await readMemberData(db, scopeFor(actor, readOwnerEmails()), id);
  if (!data) notFound();
  const { member, state, events } = data;
  // readMemberData already checked the member is in the viewer's scope.
  const [notes, tasks] = await Promise.all([notesFor(db, actor, member.id), listTasks(db, member.id)]);
  return (
    <MemberDetailView
      member={{ name: member.name, email: member.email, joinedAt: member.joinedAt.toISOString() }}
      detail={computeUserDetail(state, events, new Date(), member)}
      tasks={<StaffTasksContainer memberId={member.id} memberName={member.name || member.email} initialTasks={tasks} startNew={startNew} />}
      followUp={<MemberNotesContainer memberId={member.id} initialNotes={notes} />}
    />
  );
}

export default function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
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
            <MemberContent params={params} searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
