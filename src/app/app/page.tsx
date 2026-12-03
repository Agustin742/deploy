import { Suspense } from "react";
import { getAccess } from "@/features/auth/infrastructure/session";
import { AppShell } from "@/features/app-shell/ui/app-shell";
import { AppSkeleton } from "@/features/app-shell/ui/app-skeleton";

/** Reads the session per request, so it must stay inside Suspense with cache components. */
async function OwnerAwareShell() {
  const access = await getAccess();
  // Only decides whether the owner link is shown; the admin route and its actions re-check ownership on the server.
  return <AppShell isOwner={access.state === "allowed" && access.isOwner} />;
}

export default function AppPage() {
  return (
    <Suspense fallback={<AppSkeleton withHeader />}>
      <OwnerAwareShell />
    </Suspense>
  );
}
