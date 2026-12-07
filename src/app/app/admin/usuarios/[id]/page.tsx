import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { computeUserDetail } from "@/features/admin-metrics/domain/user-detail";
import { readMemberData } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { AdminTabs, METRICS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { MemberDetailView } from "@/features/admin-metrics/ui/member-detail-view";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { normalizeEmail } from "@/features/access/domain/email";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Usuario · Deploy your Career" };

/**
 * Owners see every member, admins only their own. The member's whole state is read here to compute counts; only `UserDetail` (counts and
 * categories) and the member's name and email reach the page.
 */
async function MemberContent({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffSession();
  if (!staff) notFound();
  const { id } = await params;
  const owners = readOwnerEmails();
  const scope = staff.role === "admin" ? { owners, mentorEmail: normalizeEmail(staff.session.user.email) } : { owners };
  const data = await readMemberData(getDb(), scope, id);
  if (!data) notFound();
  const { member, state, events } = data;
  return (
    <MemberDetailView
      member={{ name: member.name, email: member.email, joinedAt: member.joinedAt.toISOString() }}
      detail={computeUserDetail(state, events, new Date(), member)}
    />
  );
}

export default function MemberPage({ params }: { params: Promise<{ id: string }> }) {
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
          <MemberContent params={params} />
        </Suspense>
      </div>
    </>
  );
}
