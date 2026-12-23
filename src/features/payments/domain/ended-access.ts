import { goesOn, type MyPlan } from "./my-plan";

/** Why someone who was let in cannot come in now. Dates are ISO strings. */
export type EndedAccess =
  /** They used the app through a coach whose time ended. */
  | { reason: "coach" }
  /** Their own time ended. With `charging`, a subscription is still alive in Mercado Pago. */
  | { reason: "time"; endedAt: string; charging: "waiting" | "unpaid" | null };

export function endedAccess(plan: MyPlan): EndedAccess {
  if (!plan.accessUntil) return { reason: "coach" };
  const state = plan.subscription?.state;
  const charging = !state || !goesOn(state) ? null : state === "starting" ? "waiting" : "unpaid";
  return { reason: "time", endedAt: plan.accessUntil, charging };
}
