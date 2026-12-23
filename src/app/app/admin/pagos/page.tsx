import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PAYMENTS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { AdminNav } from "@/features/admin-metrics/ui/admin-nav";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireOwnerSession } from "@/features/auth/infrastructure/session";
import { readPaymentsReport } from "@/features/payments/infrastructure/payments-report";
import { PaymentsReportView } from "@/features/payments/ui/payments-report-view";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Pagos · Deploy your Career" };

/** Reads the session and the DB per request, so it must stay inside Suspense with cache components. */
async function PaymentsContent() {
  // Only the owners see the payments; admins and everyone else get the not-found UI.
  if (!(await requireOwnerSession())) notFound();
  return <PaymentsReportView report={await readPaymentsReport(getDb(), new Date())} />;
}

export default function PaymentsPage() {
  return (
    <>
      <PageHeader href={APP_PATH} label="Deploy your Career, ir a la app">
        <Link href={APP_PATH} className="text-small text-muted hover:text-ink">
          ← Volver a la app
        </Link>
      </PageHeader>
      <div className="mx-auto max-w-[1180px] px-4 pb-12 pt-6">
        <AdminNav current={PAYMENTS_PATH} />
        <Suspense fallback={<p className="text-small text-muted">Cargando…</p>}>
          <PaymentsContent />
        </Suspense>
      </div>
    </>
  );
}
