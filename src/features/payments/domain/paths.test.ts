import { expect, it } from "vitest";
import { agendaReturnUrl, pricesPathOf, readReturn, returnUrl } from "./paths";

it("comes back to the site that sold it, and never to localhost", () => {
  expect(returnUrl("https://staging.somosdeploy.com/", "solo")).toBe("https://staging.somosdeploy.com/empleo/gracias?plan=solo");
  expect(returnUrl("http://localhost:3000", "training")).toBe("https://somosdeploy.com/empleo/gracias?plan=training");
  expect(agendaReturnUrl("https://staging.somosdeploy.com/")).toBe("https://staging.somosdeploy.com/app?tab=agenda");
  expect(agendaReturnUrl("http://localhost:3000")).toBe("https://somosdeploy.com/app?tab=agenda");
});

it("reads the subscription however Mercado Pago writes it", () => {
  expect(readReturn("solo?preapproval_id=abc", undefined)).toEqual({ plan: "solo", subscriptionId: "abc" });
  expect(readReturn("solo", "abc")).toEqual({ plan: "solo", subscriptionId: "abc" });
  expect(readReturn("session", undefined)).toEqual({ plan: "session", subscriptionId: undefined });
  expect(readReturn(undefined, undefined)).toEqual({ plan: undefined, subscriptionId: undefined });
});

it("goes back to the prices of the page that sells the plan", () => {
  for (const plan of ["training", "coach-month", "coach-year"]) expect(pricesPathOf(plan)).toBe("/empleo/academy#precio");
  for (const plan of ["session", "solo", undefined]) expect(pricesPathOf(plan)).toBe("/empleo#precios");
});
