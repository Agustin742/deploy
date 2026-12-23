import { expect, it } from "vitest";
import { PLANS, type PlanId } from "@/features/payments/domain/plans";
import { pesos, PLAN_OPTIONS, returnKind } from "./plans-content";

it("offers every plan once", () => {
  const offered = PLAN_OPTIONS.flatMap(({ prices }) => prices.map(({ planId }) => planId));
  expect(offered.sort()).toEqual((Object.keys(PLANS) as PlanId[]).sort());
});

it("says free time only for the plans that have it", () => {
  for (const { planId, terms } of PLAN_OPTIONS.flatMap(({ prices }) => prices)) {
    expect([planId, /gratis/.test(terms)]).toEqual([planId, Boolean(PLANS[planId].trial)]);
  }
});

it("writes pesos with dots", () => {
  expect([pesos(900), pesos(25_000), pesos(1_500_000)]).toEqual(["$900", "$25.000", "$1.500.000"]);
});

it("reads how the buyer came back", () => {
  expect(returnKind("solo", undefined)).toBe("done");
  expect(returnKind("coach-year", "approved")).toBe("done");
  expect(returnKind("training", "approved")).toBe("training");
  expect(returnKind("training", "in_process")).toBe("pending");
  expect(returnKind("coach-year", "null")).toBe("refused");
});
