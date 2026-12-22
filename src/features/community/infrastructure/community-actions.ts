"use server";

import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { jpegData } from "@/shared/lib/jpeg";
import { checkProfile, searchWords, type MyProfileView, type PersonView, type ProfileFields } from "../domain/member-profile";
import { findMine, findPerson, hideProfile, listPeople, publishProfile, type PhotoChange, type Viewer } from "./community-repository";

export type CommunityError = "unauthorized" | "invalid" | "invalid_photo" | "failed";
type Failed = { ok: false; error: CommunityError };
export type PeopleResult = { ok: true; people: PersonView[]; more: boolean; mine: MyProfileView | null } | Failed;
export type PersonResult = { ok: true; person: PersonView | null } | Failed;
export type MyProfileResult = { ok: true; mine: MyProfileView | null } | Failed;

/** What the editor sends. `photo` is a JPEG data URL, `null` to remove it, or left out to keep it. */
export interface SaveProfileInput extends ProfileFields {
  photo?: string | null;
}

/** Signed-in people only. The profile changed is always the session's own: no argument names another person. */
async function asMember<T extends { ok: true }>(run: (db: Database, viewer: Viewer) => Promise<T | Failed>): Promise<T | Failed> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    return await run(getDb(), { userId: session.user.id, owners: readOwnerEmails() });
  } catch (error) {
    console.error("Community action failed", error);
    return { ok: false, error: "failed" };
  }
}

/** One page of the community, with the person's own profile. */
export async function loadPeople(query: string, offset: number): Promise<PeopleResult> {
  return asMember(async (db, viewer) => {
    const from = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
    return { ok: true as const, ...(await listPeople(db, viewer, searchWords(query), from)), mine: await findMine(db, viewer) };
  });
}

/** One person, opened from the board. Null when their profile is no longer shown. */
export async function loadPerson(id: number): Promise<PersonResult> {
  return asMember(async (db, viewer) => ({ ok: true as const, person: Number.isSafeInteger(id) ? await findPerson(db, viewer, id) : null }));
}

/** Saves the person's own profile and shows it to the community. */
export async function publishMyProfile(input: SaveProfileInput): Promise<MyProfileResult> {
  return asMember<Extract<MyProfileResult, { ok: true }>>(async (db, viewer) => {
    const { fields, issues } = checkProfile(input);
    if (Object.keys(issues).length) return { ok: false, error: "invalid" };
    let photo: PhotoChange = input.photo === null ? null : undefined;
    if (input.photo != null) {
      const data = jpegData(input.photo);
      if (!data) return { ok: false, error: "invalid_photo" };
      photo = data;
    }
    await publishProfile(db, viewer.userId, fields, photo);
    return { ok: true as const, mine: await findMine(db, viewer) };
  });
}

export async function hideMyProfile(): Promise<MyProfileResult> {
  return asMember(async (db, viewer) => {
    await hideProfile(db, viewer.userId);
    return { ok: true as const, mine: await findMine(db, viewer) };
  });
}
