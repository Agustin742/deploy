import { PUBLIC_ORIGIN } from "@/shared/config/public-origin";
import type { PlanId } from "./plans";

/** The prices of Deploy Your Career, which also lead to those of Academy. */
export const PRICES_PATH = "/empleo#precios";

/** The training and the platform for coaches are sold in Academy. */
export const ACADEMY_PRICES_PATH = "/empleo/academy#precio";
const ACADEMY_PLANS: readonly string[] = ["coach-month", "coach-year", "training"] satisfies PlanId[];

/** The prices where a plan is sold. */
export const pricesPathOf = (plan: string | undefined): string => (plan && ACADEMY_PLANS.includes(plan) ? ACADEMY_PRICES_PATH : PRICES_PATH);

/** Where Mercado Pago sends back a member who pays from the Agenda. */
export const AGENDA_PATH = "/app?tab=agenda";

/** Where Mercado Pago sends the buyer back. */
export const RETURN_PATH = "/empleo/gracias";

/** Mercado Pago refuses localhost, so a purchase tried on a developer's machine comes back to the published site. */
function publicUrl(baseUrl: string, path: string): string {
  const { hostname, origin } = new URL(baseUrl);
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  return `${isLocal ? PUBLIC_ORIGIN : origin}${path}`;
}

export const returnUrl = (baseUrl: string, planId: PlanId): string => publicUrl(baseUrl, `${RETURN_PATH}?plan=${planId}`);

/**
 * Mercado Pago adds the id of a subscription with a second "?", so it arrives inside the plan:
 * `?plan=solo?preapproval_id=abc`.
 */
export function readReturn(plan: string | undefined, preapprovalId: string | undefined): { plan?: string; subscriptionId?: string } {
  const [name, rest] = plan?.split("?") ?? [];
  return { plan: name, subscriptionId: preapprovalId ?? new URLSearchParams(rest).get("preapproval_id") ?? undefined };
}

export const agendaReturnUrl = (baseUrl: string): string => publicUrl(baseUrl, AGENDA_PATH);
