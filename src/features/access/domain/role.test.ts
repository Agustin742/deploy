import { describe, expect, it } from "vitest";
import { canManage, isListedRole, isStaff, mentorForNew, type Actor, type Entry } from "./role";

const owner: Actor = { email: "owner@x.com", role: "owner" };
const admin: Actor = { email: "admin@x.com", role: "admin" };
const mine: Entry = { email: "ana@x.com", role: "member", mentorEmail: "admin@x.com" };
const ownerPool: Entry = { email: "bea@x.com", role: "member", mentorEmail: null };
const otherAdmin: Entry = { email: "other@x.com", role: "admin", mentorEmail: null };

describe("roles", () => {
  it("lets the owner manage every entry", () => {
    for (const entry of [mine, ownerPool, otherAdmin]) expect(canManage(owner, entry)).toBe(true);
  });

  it("lets an admin manage only their own members, never admins", () => {
    expect(canManage(admin, mine)).toBe(true);
    expect(canManage(admin, ownerPool)).toBe(false);
    expect(canManage(admin, { ...mine, mentorEmail: "someone@x.com" })).toBe(false);
    expect(canManage(admin, otherAdmin)).toBe(false);
    expect(canManage(admin, { ...otherAdmin, mentorEmail: admin.email })).toBe(false);
  });

  it("assigns what an admin adds to that admin and what the owner adds to the owner pool", () => {
    expect(mentorForNew(admin)).toBe("admin@x.com");
    expect(mentorForNew(owner)).toBeNull();
  });

  it("recognizes listed and staff roles", () => {
    expect(isListedRole("admin")).toBe(true);
    expect(isListedRole("member")).toBe(true);
    expect(isListedRole("owner")).toBe(false);
    expect(isListedRole("x")).toBe(false);
    expect(isStaff("owner")).toBe(true);
    expect(isStaff("admin")).toBe(true);
    expect(isStaff("member")).toBe(false);
    expect(isStaff(null)).toBe(false);
  });
});
