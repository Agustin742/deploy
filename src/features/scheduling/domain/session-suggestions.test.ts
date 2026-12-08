import { describe, expect, it } from "vitest";
import type { MemberSummary } from "@/features/admin-metrics/domain/overview";
import { suggestSessions } from "./session-suggestions";

const NOW = new Date("2026-12-08T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const member = (id: string, health: MemberSummary["health"] = "on_track"): MemberSummary =>
  ({ id, name: id, email: `${id}@example.com`, health, reason: null, daysInactive: null }) as MemberSummary;

describe("suggestSessions", () => {
  it("leaves out members who already have a session coming up", () => {
    const out = suggestSessions([member("ana"), member("eva")], new Set(["ana"]), new Map(), NOW);
    expect(out.map((s) => s.member.id)).toEqual(["eva"]);
  });

  it("suggests whoever never had a session, or had the last one three weeks ago or more", () => {
    const last = new Map([
      ["recent", daysAgo(20)],
      ["due", daysAgo(21)],
    ]);
    const out = suggestSessions([member("recent"), member("due"), member("never")], new Set(), last, NOW);
    expect(out).toEqual([
      { member: expect.objectContaining({ id: "never" }), daysSinceSession: null },
      { member: expect.objectContaining({ id: "due" }), daysSinceSession: 21 },
    ]);
  });

  it("suggests a member who is falling behind even after a recent session", () => {
    const last = new Map([["sofi", daysAgo(3)]]);
    const out = suggestSessions([member("sofi", "attention")], new Set(), last, NOW);
    expect(out).toEqual([{ member: expect.objectContaining({ id: "sofi" }), daysSinceSession: 3 }]);
  });

  it("lists inactive first, then needing attention, then the longest without a session", () => {
    const last = new Map([
      ["a", daysAgo(40)],
      ["b", daysAgo(25)],
      ["c", daysAgo(30)],
    ]);
    const members = [member("b"), member("c"), member("a"), member("att", "attention"), member("off", "inactive"), member("new")];
    const out = suggestSessions(members, new Set(), last, NOW);
    expect(out.map((s) => s.member.id)).toEqual(["off", "att", "new", "a", "c", "b"]);
  });
});
