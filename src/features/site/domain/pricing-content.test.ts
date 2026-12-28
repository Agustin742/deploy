import { expect, it } from "vitest";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import { priceGroups, returnKind } from "./pricing-content";

const ALL_TERMS = priceGroups("Argentina").flatMap(({ options }) => options.flatMap(({ terms, yearly }) => (yearly ? [terms, yearly] : [terms])));

it("offers every plan once", () => {
  expect(ALL_TERMS.map(({ planId }) => planId).sort()).toEqual((Object.keys(PLANS) as PlanId[]).sort());
});

it("says nothing is paid today only for the plans with free time", () => {
  for (const { planId, when } of ALL_TERMS) {
    expect([planId, when("1 de enero").strong === "Hoy no pagás nada."]).toEqual([planId, Boolean(PLANS[planId].trial)]);
  }
});

it("reads how the buyer came back", () => {
  expect(returnKind("solo", undefined)).toBe("done");
  expect(returnKind("coach-year", "approved")).toBe("done");
  expect(returnKind("session", "approved")).toBe("session");
  expect(returnKind("training", "approved")).toBe("training");
  expect(returnKind("training", "in_process")).toBe("pending");
  expect(returnKind("session", "null")).toBe("refused");
});

it("writes every price in the money of the chosen country, keeping the proportions between plans", () => {
  const pricesIn = (country: string) =>
    priceGroups(country).flatMap(({ options }) => options.flatMap(({ terms, yearly }) => [terms.price, ...(yearly ? [yearly.price] : [])]));
  expect(pricesIn("Argentina")).toEqual(["ARS 75.000", "ARS 25.000", "ARS 50.000", "ARS 500.000", "ARS 350.000"]);
  expect(pricesIn("México")).toEqual(["MXN 918", "MXN 305", "MXN 610", "MXN 6.100", "MXN 4.270"]);
  expect(pricesIn("España")).toEqual(["43,20 €", "14,50 €", "29 €", "290 €", "203 €"]);
  expect(JSON.stringify(priceGroups("México").map(({ options }) => options.map((o) => [o, o.yearly?.when(""), o.terms.when("")])))).not.toContain("ARS");
});

it("does not promise abroad what only Mercado Pago does: the date of the first charge and the instalments", () => {
  const options = priceGroups("Chile").flatMap((group) => group.options);
  for (const { per, terms } of options) expect(JSON.stringify([per, terms.when("1 de enero")])).not.toMatch(/1 de enero|cuotas/);
});
