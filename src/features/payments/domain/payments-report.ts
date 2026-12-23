import { PLANS, type PlanId } from "./plans";

/** The access of the person now; null when they are not on the list. */
export type Access = { role: string; hasEnd: boolean } | null;

export interface PaymentRow {
  id: string;
  email: string;
  planId: string;
  amount: number;
  received: number;
  /** As Mercado Pago names it. */
  status: string;
  counted: boolean;
  granted: boolean;
  at: Date;
  access: Access;
}

/** A subscription Mercado Pago keeps alive. `role`: the one its plan gives. */
export interface RunningSubscription {
  email: string;
  planId: string;
  role: string;
  access: Access;
}

export type PaymentState = "paid" | "short" | "returned" | "disputed" | "refused" | "pending";

/**
 * - `make_coach`: paid for a coach's access while being a client; the founders change it by hand.
 * - `short`: paid less than the price, so it opened nothing.
 * - `needless`: a subscription goes on for someone who gets nothing from it.
 * - `twice`: more than one subscription goes on for the same person.
 */
export type AttentionKind = "make_coach" | "short" | "needless" | "twice";

export interface Attention {
  kind: AttentionKind;
  email: string;
  name: string;
}

export interface PaymentsReport {
  attention: Attention[];
  /** Counted payments of the current month, in Argentina. */
  month: { charged: number; received: number };
  /** Newest first. Dates are ISO strings. */
  payments: { id: string; email: string; name: string; amount: number; received: number; state: PaymentState; at: string }[];
}

export const planName = (planId: string): string => PLANS[planId as PlanId]?.name ?? planId;

const MONTH = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit" });

export function paymentState({ status, counted }: Pick<PaymentRow, "status" | "counted">): PaymentState {
  if (status === "refunded") return "returned";
  if (status === "charged_back") return "disputed";
  if (status === "rejected" || status === "cancelled") return "refused";
  if (counted) return "paid";
  return status === "approved" ? "short" : "pending";
}

/** What was charged and what the founders have to do. An item goes away by itself once it is solved. */
export function paymentsReport(rows: readonly PaymentRow[], running: readonly RunningSubscription[], now: Date): PaymentsReport {
  const attention: Attention[] = [];
  const add = (kind: AttentionKind, email: string, planId: string) => {
    const name = planName(planId);
    if (!attention.some((item) => item.kind === kind && item.email === email && item.name === name)) attention.push({ kind, email, name });
  };
  for (const row of rows) {
    const givesCoach = row.planId === "training" || row.planId === "coach-year";
    if (givesCoach && row.counted && !row.granted && row.access?.role === "member") add("make_coach", row.email, row.planId);
    if (paymentState(row) === "short") add("short", row.email, row.planId);
  }
  running.forEach(({ email, planId, role, access }, index) => {
    if (access && (!access.hasEnd || access.role !== role)) add("needless", email, planId);
    if (running.findIndex((other) => other.email === email) !== index && !attention.some((item) => item.kind === "twice" && item.email === email)) add("twice", email, planId);
  });

  const thisMonth = rows.filter((row) => row.counted && MONTH.format(row.at) === MONTH.format(now));
  const total = (pick: (row: PaymentRow) => number) => thisMonth.reduce((sum, row) => sum + pick(row), 0);
  return {
    attention,
    month: { charged: total(({ amount }) => amount), received: total(({ received }) => received) },
    payments: rows
      .toSorted((a, b) => b.at.getTime() - a.at.getTime())
      .map((row) => ({ id: row.id, email: row.email, name: planName(row.planId), amount: row.amount, received: row.received, state: paymentState(row), at: row.at.toISOString() })),
  };
}
