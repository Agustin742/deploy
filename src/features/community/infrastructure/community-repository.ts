import { and, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { hasActiveAccess } from "@/features/access/infrastructure/active-access";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { PAGE_SIZE, type MyProfileView, type PersonView, type ProfileFields } from "../domain/member-profile";
import { memberProfiles as p } from "./schema";

/** Who is looking, and which emails are owners (they come from the environment, not from a table). */
export interface Viewer {
  userId: string;
  owners: string[];
}

const columns = {
  id: p.id,
  userId: p.userId,
  name: p.name,
  what: p.what,
  city: p.city,
  help: p.help,
  seeks: p.seeks,
  about: p.about,
  linkedin: p.linkedin,
  portfolio: p.portfolio,
  published: p.published,
  photoVersion: p.photoVersion,
  email: user.email,
};

type Row = Omit<MyProfileView, "photo" | "host" | "mine"> & { userId: string; photoVersion: string; email: string };

export const photoPath = (id: number, version: string) => (version ? `/api/comunidad/${id}/foto?v=${version}` : null);

/** The account's id and email stay on the server. */
function toView({ userId, photoVersion, email, ...row }: Row, viewer: Viewer): MyProfileView {
  return {
    ...row,
    photo: photoPath(row.id, photoVersion),
    host: viewer.owners.includes(email.toLowerCase()),
    mine: userId === viewer.userId,
  };
}

const isOwner = (owners: string[]): SQL => (owners.length ? inArray(user.email, owners) : sql`false`);

/** Published by someone who can still use the app: a person taken off the list, or whose access ended, stops being shown. */
export const visible = (owners: string[]) => and(eq(p.published, true), or(hasActiveAccess(new Date()), isOwner(owners)));

const likeText = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;

/** One page of the community: the host first, then the newest. Every word has to appear somewhere in the profile. */
export async function listPeople(db: Database, viewer: Viewer, words: string[], offset: number): Promise<{ people: PersonView[]; more: boolean }> {
  const text = sql`concat_ws(' ', ${p.name}, ${p.what}, ${p.city}, ${p.help}, ${p.seeks}, ${p.about})`;
  const rows = await db
    .select(columns)
    .from(p)
    .innerJoin(user, eq(user.id, p.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(visible(viewer.owners), ...words.map((w) => sql`${text} like ${likeText(w)}`)))
    .orderBy(desc(isOwner(viewer.owners)), desc(p.publishedAt), desc(p.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return { people: rows.slice(0, PAGE_SIZE).map((row) => toView(row, viewer)), more: rows.length > PAGE_SIZE };
}

export async function findMine(db: Database, viewer: Viewer): Promise<MyProfileView | null> {
  const [row] = await db.select(columns).from(p).innerJoin(user, eq(user.id, p.userId)).where(eq(p.userId, viewer.userId));
  return row ? toView(row, viewer) : null;
}

/** One profile the person may see, or null. */
export async function findPerson(db: Database, viewer: Viewer, id: number): Promise<PersonView | null> {
  const [row] = await db
    .select(columns)
    .from(p)
    .innerJoin(user, eq(user.id, p.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(p.id, id), visible(viewer.owners)));
  return row ? toView(row, viewer) : null;
}

/** New base64 to store, `null` to remove the photo, `undefined` to leave it as it is. */
export type PhotoChange = string | null | undefined;

/** Saves the profile and shows it. */
export async function publishProfile(db: Database, userId: string, fields: ProfileFields, photo: PhotoChange): Promise<void> {
  const now = new Date();
  const set = {
    ...fields,
    ...(photo === undefined ? {} : { photo: photo ?? "", photoVersion: photo ? now.getTime().toString(36) : "" }),
  };
  // Coming back counts as new; editing a profile already shown does not move it.
  const [before] = await db.select({ published: p.published }).from(p).where(eq(p.userId, userId));
  await db
    .insert(p)
    .values({ ...set, userId, published: true, publishedAt: now })
    .onDuplicateKeyUpdate({ set: { ...set, published: true, ...(before?.published ? {} : { publishedAt: now }) } });
}

/** Stops showing the profile and keeps its texts. */
export async function hideProfile(db: Database, userId: string): Promise<void> {
  await db.update(p).set({ published: false }).where(eq(p.userId, userId));
}

/** The photo as base64, for someone who may see that profile; null otherwise. */
export async function findPhoto(db: Database, viewer: Viewer, id: number): Promise<string | null> {
  const [row] = await db
    .select({ photo: p.photo })
    .from(p)
    .innerJoin(user, eq(user.id, p.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(p.id, id), or(eq(p.userId, viewer.userId), visible(viewer.owners))));
  return row?.photo || null;
}
