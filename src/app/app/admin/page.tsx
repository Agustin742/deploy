import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { AccessAdminContainer } from "@/features/access/ui/access-admin-container";
import { ADMIN_PATH, AdminTabs } from "@/features/admin-metrics/ui/admin-tabs";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireOwnerSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Accesos · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function AdminContent() {
  // Owners only; anyone else gets the not-found UI (the /app layout already required a signed-in, allowed user).
  if (!(await requireOwnerSession())) notFound();
  const rows = await listAllowed(getDb());
  return (
    <AccessAdminContainer
      owners={readOwnerEmails()}
      initialEmails={rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
    />
  );
}

export default function AdminPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminTabs current={ADMIN_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <AdminContent />
        </Suspense>
      </div>
    </>
  );
}
