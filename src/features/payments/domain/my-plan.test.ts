import { describe, expect, it } from "vitest";
import { openAfterCancel, subscriptionState } from "./my-plan";

const NOW = new Date("2027-01-10T12:00:00Z");
const BEFORE = new Date("2027-01-09T12:00:00Z");
const JUST_NOW = new Date("2027-01-10T09:00:00Z");
const AFTER = new Date("2027-01-20T12:00:00Z");

describe("state of a subscription", () => {
  it.each([
    ["authorized", AFTER, false, "free"],
    ["authorized", AFTER, true, "active"],
    ["authorized", JUST_NOW, true, "due"],
    ["authorized", JUST_NOW, false, "due"],
    ["authorized", BEFORE, true, "late"],
    ["authorized", null, false, "starting"],
    ["paused", AFTER, true, "paused"],
    ["cancelled", AFTER, true, "cancelled"],
  ] as const)("%s until %s, charged %s: %s", (status, paidUntil, charged, state) => {
    expect(subscriptionState({ status, paidUntil, charged }, NOW)).toBe(state);
  });
});

it("tells until when the access stays after cancelling", () => {
  const accessEnd = new Date("2027-01-27T12:00:00Z");
  expect(openAfterCancel({ accessUntil: accessEnd, accessEnd, paidUntil: AFTER })).toEqual(AFTER);
  // A session paid apart moved the end: that time is not lost.
  const later = new Date("2027-02-20T12:00:00Z");
  expect(openAfterCancel({ accessUntil: later, accessEnd, paidUntil: AFTER })).toEqual(later);
  expect(openAfterCancel({ accessUntil: null, accessEnd, paidUntil: AFTER })).toBeNull();
});
