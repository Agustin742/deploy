import { Suspense } from "react";
import { getAccess } from "@/features/auth/infrastructure/session";
import { AppShell } from "@/features/app-shell/ui/app-shell";
import { AppSkeleton } from "@/features/app-shell/ui/app-skeleton";
import { isStaff } from "@/features/access/domain/role";

/** Reads the session per request, so it must stay inside Suspense with cache components. */
async function OwnerAwareShell() {
  const access = await getAccess();
  const allowed = access.state === "allowed";
  // canAdmin only decides whether the admin link is shown; the admin routes and their actions re-check the role on the server.
  return <AppShell canAdmin={allowed && isStaff(access.role)} email={allowed ? access.session.user.email : ""} />;
}

export default function AppPage() {
  return (
    <Suspense fallback={<AppSkeleton withHeader />}>
      <OwnerAwareShell />
    </Suspense>
  );
}
