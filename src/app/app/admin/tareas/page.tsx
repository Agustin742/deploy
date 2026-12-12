import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { normalizeEmail } from "@/features/access/domain/email";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { TASKS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { readTaskBoard } from "@/features/member-tasks/infrastructure/task-board";
import { TaskBoardView } from "@/features/member-tasks/ui/task-board-view";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Tareas · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function TasksContent() {
  // Owners see every member, admins only the ones they follow; anyone else gets the not-found UI.
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const actor = { email: normalizeEmail(staff.session.user.email), role: staff.role };
  return <TaskBoardView members={await readTaskBoard(getDb(), scopeFor(actor, readOwnerEmails()))} />;
}

export default function TasksPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={TASKS_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <TasksContent />
          </Suspense>
        </div>
      </div>
    </>
  );
}
