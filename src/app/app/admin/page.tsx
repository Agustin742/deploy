import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { visibleEntries } from "@/features/access/infrastructure/visible-entries";
import { AccessAdminContainer } from "@/features/access/ui/access-admin-container";
import { ADMIN_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { normalizeEmail } from "@/features/access/domain/email";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Accesos · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function AdminContent() {
  // Owners and admins; anyone else gets the not-found UI (the /app layout already required a signed-in, allowed user).
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const actor = { email: normalizeEmail(staff.session.user.email), role: staff.role };
  return (
    <AccessAdminContainer
      viewer={staff.role}
      owners={staff.role === "owner" ? readOwnerEmails() : []}
      initialEmails={await visibleEntries(getDb(), actor)}
    />
  );
}

export default function AdminPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={ADMIN_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <AdminContent />
          </Suspense>
        </div>
      </div>
    </>
  );
}
