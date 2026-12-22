/**
 * What is sold on the platform, in Argentine pesos. The only place with these prices; they are
 * reviewed every 3 months. A purchase keeps the price of its day, so a change here never touches it.
 */
export type PlanId = "solo" | "coach-month" | "coach-year" | "training";

export interface Plan {
  name: string;
  amount: number;
  /** "monthly" is charged automatically every month; "once" is a single payment that gives a year. */
  charge: "monthly" | "once";
  /** Free time before the first charge. */
  trial?: { frequency: number; unit: "days" | "months" };
  /** Most instalments the buyer can choose. */
  instalments?: number;
}

export const PLANS: Record<PlanId, Plan> = {
  solo: { name: "Plataforma sin coach", amount: 25_000, charge: "monthly", trial: { frequency: 7, unit: "days" } },
  "coach-month": { name: "Plataforma para coaches", amount: 50_000, charge: "monthly", trial: { frequency: 1, unit: "months" } },
  "coach-year": { name: "Plataforma para coaches, un año", amount: 500_000, charge: "once" },
  // Provisional price: still to be agreed between the founders.
  training: { name: "Capacitación para coaches", amount: 350_000, charge: "once", instalments: 3 },
};
