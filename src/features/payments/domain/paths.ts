import type { PlanId } from "./plans";

export const PLANS_PATH = "/planes";

/** Where Mercado Pago sends the buyer back. */
export const RETURN_PATH = "/planes/gracias";

const PUBLIC_ORIGIN = "https://somosdeploy.com";

/** Mercado Pago refuses localhost, so a purchase tried on a developer's machine comes back to the published site. */
export function returnUrl(baseUrl: string, planId: PlanId): string {
  const { hostname, origin } = new URL(baseUrl);
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  return `${isLocal ? PUBLIC_ORIGIN : origin}${RETURN_PATH}?plan=${planId}`;
}
