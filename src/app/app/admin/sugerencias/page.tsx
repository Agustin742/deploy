import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { normalizeEmail } from "@/features/access/domain/email";
import { AdminTabs, SUGGESTIONS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { listForStaff } from "@/features/suggestions/infrastructure/suggestions-repository";
import { StaffSuggestionsView } from "@/features/suggestions/ui/staff-suggestions-view";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Sugerencias · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function SuggestionsContent() {
  // Owners read every suggestion, admins only their own members'; anyone else gets the not-found UI.
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const isOwner = staff.role === "owner";
  const suggestions = await listForStaff(getDb(), isOwner ? {} : { mentorEmail: normalizeEmail(staff.session.user.email) });
  return <StaffSuggestionsView suggestions={suggestions} isOwner={isOwner} />;
}

export default function SuggestionsPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminTabs current={SUGGESTIONS_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <SuggestionsContent />
        </Suspense>
      </div>
    </>
  );
}
