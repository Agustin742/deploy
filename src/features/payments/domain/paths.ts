import type { PlanId } from "./plans";

/** Where everything is sold: the prices of Deploy Your Career. */
export const PRICES_PATH = "/empleo#precios";

/** Where Mercado Pago sends back a member who pays from the Agenda. */
export const AGENDA_PATH = "/app?tab=agenda";

/** Where Mercado Pago sends the buyer back. */
export const RETURN_PATH = "/empleo/gracias";

const PUBLIC_ORIGIN = "https://somosdeploy.com";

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
