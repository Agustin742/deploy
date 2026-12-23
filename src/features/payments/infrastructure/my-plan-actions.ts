"use server";

import { requireAllowedSession, signedInEmail } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { goesOn, type MyPlanResult } from "../domain/my-plan";
import { readMyPlan } from "./my-plan";
import { stopCharging } from "./stop-charging";

/** Server actions are public endpoints: whose plan it is comes from the session, never from arguments. */
export async function loadMyPlan(): Promise<MyPlanResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    return { ok: true, plan: await readMyPlan(getDb(), session.user.email, new Date()) };
  } catch (error) {
    console.error("Reading a plan failed", error);
    return { ok: false, error: "failed" };
  }
}

/**
 * Cancels the person's subscription in Mercado Pago. What they paid stays theirs until its end. It works
 * without access too: a subscription that could not be charged goes on after the access ended.
 */
export async function cancelMyPlan(): Promise<MyPlanResult> {
  const email = await signedInEmail();
  if (!email) return { ok: false, error: "unauthorized" };
  const db = getDb();
  if (!(await stopCharging(db, email))) return { ok: false, error: "failed" };
  try {
    const plan = await readMyPlan(db, email, new Date());
    // Mercado Pago may not know the subscription, which is no error: nobody is told it ended while it goes on.
    if (plan.subscription && goesOn(plan.subscription.state)) {
      console.error("[mercado-pago] a subscription goes on after cancelling it");
      return { ok: false, error: "failed" };
    }
    return { ok: true, plan };
  } catch (error) {
    console.error("Reading a plan after cancelling failed", error);
    return { ok: false, error: "failed" };
  }
}
