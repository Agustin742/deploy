import { Suspense } from "react";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { AdminTabs, type AdminTabPath } from "./admin-tabs";

async function ViewerTabs({ current }: { current: AdminTabPath }) {
  const staff = await requireStaffSession();
  return <AdminTabs current={current} owner={staff?.role === "owner"} />;
}

/**
 * The admin tabs for whoever is looking. The role comes from the session, which is read per request, so it
 * waits in Suspense behind the tabs everyone gets.
 */
export function AdminNav({ current }: { current: AdminTabPath }) {
  return (
    <Suspense fallback={<AdminTabs current={current} />}>
      <ViewerTabs current={current} />
    </Suspense>
  );
}
