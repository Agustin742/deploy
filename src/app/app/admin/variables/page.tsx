import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { normalizeEmail } from "@/features/access/domain/email";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { VARIABLES_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { listCoachVariables } from "@/features/plan/infrastructure/coach-variables-repository";
import { CoachVariablesContainer } from "@/features/plan/ui/coach-variables-container";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Variables · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function VariablesContent() {
  // An admin edits their own list, owners the owners' list; anyone else gets the not-found UI.
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const key = staff.role === "admin" ? normalizeEmail(staff.session.user.email) : null;
  return <CoachVariablesContainer initialVariables={await listCoachVariables(getDb(), key)} />;
}

export default function VariablesPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={VARIABLES_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <VariablesContent />
          </Suspense>
        </div>
      </div>
    </>
  );
}
