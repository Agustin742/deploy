import { expect, it } from "vitest";
import { createAttemptLimit, MAX_ATTEMPTS_PER_HOUR } from "./attempts";

it("stops an address that tries too much, not the others, and lets it try again after an hour", () => {
  const allows = createAttemptLimit();
  for (let i = 0; i < MAX_ATTEMPTS_PER_HOUR; i++) expect(allows("1.1.1.1", i)).toBe(true);
  expect(allows("1.1.1.1", 100)).toBe(false);
  expect(allows("2.2.2.2", 100)).toBe(true);
  expect(allows("1.1.1.1", 3_600_000 + 100)).toBe(true);
});
