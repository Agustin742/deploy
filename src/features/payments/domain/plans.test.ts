import { expect, it } from "vitest";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { PLANS, pesos } from "./plans";

it("charges for a session what the site shows for Argentina", () => {
  expect(SESSION_PRICES[0]).toMatchObject({ country: "Argentina", promo: `ARS ${pesos(PLANS.session.amount).slice(1)}` });
});
