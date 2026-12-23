/**
 * - `free`: in the free time, nothing charged yet.
 * - `active`: the last charge is paid.
 * - `due`: the day of a charge came and Mercado Pago has not made it yet, which can take hours.
 * - `late`: a charge did not come in; the access stays open for some days.
 * - `starting`: accepted, waiting for its first charge.
 * - `paused`: Mercado Pago stopped charging it.
 * - `cancelled`: nothing else will be charged.
 */
export type SubscriptionState = "free" | "active" | "due" | "late" | "starting" | "paused" | "cancelled";

/** What a person sees about their own access. Dates are ISO strings. */
export interface MyPlan {
  /** When the access ends; null when it has no end date. While a subscription goes on, the next charge moves it. */
  accessUntil: string | null;
  subscription: {
    name: string;
    amount: number;
    state: SubscriptionState;
    /** End of the free time or of the last month paid: the day of the next charge while it goes on. */
    paidUntil: string | null;
    /** Until when they could still come in after cancelling now. */
    openAfterCancel: string | null;
  } | null;
  payments: { id: string; name: string; amount: number; paidAt: string; returned: boolean }[];
}

export type MyPlanResult = { ok: true; plan: MyPlan } | { ok: false; error: "unauthorized" | "failed" };

/** How long a charge can take before it is called a failed one. */
const CHARGE_DELAY_MS = 24 * 60 * 60 * 1000;

export function subscriptionState(input: { status: string | null; paidUntil: Date | null; charged: boolean }, now: Date): SubscriptionState {
  if (input.status === "cancelled") return "cancelled";
  if (input.status === "paused") return "paused";
  if (!input.paidUntil) return "starting";
  if (input.paidUntil <= now) return now.getTime() - input.paidUntil.getTime() < CHARGE_DELAY_MS ? "due" : "late";
  return input.charged ? "active" : "free";
}

/** Cancelling takes away the days given to retry a charge, but never time that came from another payment. */
export function openAfterCancel(input: { accessUntil: Date | null; accessEnd: Date | null; paidUntil: Date | null }): Date | null {
  const { accessUntil, accessEnd, paidUntil } = input;
  return accessUntil && accessEnd && accessUntil.getTime() === accessEnd.getTime() ? paidUntil : accessUntil;
}

export const goesOn = (state: SubscriptionState): boolean => state !== "cancelled";
