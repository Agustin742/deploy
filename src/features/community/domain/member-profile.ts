/** What a person writes about themselves. */
export interface ProfileFields {
  name: string;
  /** What they do. */
  what: string;
  city: string;
  /** What they can give a hand with. */
  help: string;
  seeks: string;
  about: string;
  linkedin: string;
  portfolio: string;
}

/** A published profile as the rest of the community sees it. Never carries the email. */
export interface PersonView extends ProfileFields {
  id: number;
  /** URL of the photo, or null when there is none. */
  photo: string | null;
  /** The owner of the program: gets the frog and goes first. */
  host: boolean;
  mine: boolean;
}

/** The signed-in person's own profile, published or hidden. */
export interface MyProfileView extends PersonView {
  published: boolean;
}

export type ProfileField = keyof ProfileFields;
export type ProfileIssue = "missing" | "long" | "invalid";
export type ProfileIssues = Partial<Record<ProfileField, ProfileIssue>>;

export const MAX_LENGTH: Record<ProfileField, number> = {
  name: 80, what: 80, city: 80, help: 200, seeks: 200, about: 600, linkedin: 300, portfolio: 300,
};
export const PROFILE_FIELDS = Object.keys(MAX_LENGTH) as ProfileField[];

/** People per page of the list. */
export const PAGE_SIZE = 20;

/** A web address written with or without https://, or null. Only web addresses, so a link can never run code. */
function webAddress(text: string): URL | null {
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

const isLinkedin = (url: URL) => url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com");

/** The full address of a LinkedIn page, or null. */
export function linkedinAddress(text: string): string | null {
  const url = webAddress(text);
  return url && isLinkedin(url) ? url.href : null;
}

/** Cleans what the person typed (or whatever a caller sent) and says what is wrong, field by field. */
export function checkProfile(input: unknown): { fields: ProfileFields; issues: ProfileIssues } {
  const raw = (input ?? {}) as Partial<Record<ProfileField, unknown>>;
  const issues: ProfileIssues = {};
  const clean = (key: ProfileField) => {
    const typed = raw[key];
    const text = typeof typed === "string" ? typed.trim() : "";
    // Only "about" may have more than one line.
    return key === "about" ? text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n") : text.replace(/\s+/g, " ");
  };
  const fields = Object.fromEntries(PROFILE_FIELDS.map((key) => [key, clean(key)])) as unknown as ProfileFields;
  for (const key of ["linkedin", "portfolio"] as const) {
    if (!fields[key]) continue;
    const url = webAddress(fields[key]);
    if (!url || (key === "linkedin" && !isLinkedin(url))) issues[key] = "invalid";
    else fields[key] = url.href;
  }
  for (const key of ["name", "what"] as const) if (!fields[key]) issues[key] = "missing";
  for (const key of PROFILE_FIELDS) if (fields[key].length > MAX_LENGTH[key]) issues[key] = "long";
  return { fields, issues };
}

/** The words of a search, at most five, so a pasted paragraph does not become a huge query. */
export const searchWords = (query: unknown): string[] =>
  typeof query === "string" ? query.slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 5) : [];
