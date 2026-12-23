import { expect, it } from "vitest";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import { PRICE_GROUPS, returnKind } from "./pricing-content";

const ALL_TERMS = PRICE_GROUPS.flatMap(({ options }) => options.flatMap(({ terms, yearly }) => (yearly ? [terms, yearly] : [terms])));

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
