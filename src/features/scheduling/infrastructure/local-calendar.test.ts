import { expect, it } from "vitest";
import { usesLocalCalendar } from "./local-calendar";

it("is never on in a published build, nor without asking for it", () => {
  expect(usesLocalCalendar({ NODE_ENV: "development", LOCAL_CALENDAR: "1" })).toBe(true);
  expect(usesLocalCalendar({ NODE_ENV: "production", LOCAL_CALENDAR: "1" })).toBe(false);
  expect(usesLocalCalendar({ NODE_ENV: "development" })).toBe(false);
});
