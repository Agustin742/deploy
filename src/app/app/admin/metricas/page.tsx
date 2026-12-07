import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { computeOverview } from "@/features/admin-metrics/domain/overview";
import { readOverviewInput } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { AdminTabs, METRICS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { MetricsOverviewView, parseRosterFilter } from "@/features/admin-metrics/ui/metrics-overview-view";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireOwnerSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Métricas · Deploy your Career" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function MetricsContent({ searchParams }: { searchParams: SearchParams }) {
  // Owners only; anyone else gets the not-found UI.
  if (!(await requireOwnerSession())) notFound();
  const [input, params] = await Promise.all([readOverviewInput(getDb(), readOwnerEmails()), searchParams]);
  return <MetricsOverviewView overview={computeOverview(input, new Date())} filter={parseRosterFilter(params.ver)} />;
}

export default function MetricsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminTabs current={METRICS_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <MetricsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
