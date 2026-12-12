import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SUGGESTIONS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireOwnerSession } from "@/features/auth/infrastructure/session";
import { listSuggestions } from "@/features/suggestions/infrastructure/suggestions-repository";
import { StaffSuggestionsView } from "@/features/suggestions/ui/staff-suggestions-view";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Sugerencias · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function SuggestionsContent() {
  // Only the owner reads suggestions; admins and everyone else get the not-found UI.
  if (!(await requireOwnerSession())) notFound();
  return <StaffSuggestionsView suggestions={await listSuggestions(getDb())} />;
}

export default function SuggestionsPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app" wide>
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 lg:flex lg:gap-8">
        <AdminNav current={SUGGESTIONS_PATH} />
        <div className="min-w-0 flex-1">
          <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
            <SuggestionsContent />
          </Suspense>
        </div>
      </div>
    </>
  );
}
