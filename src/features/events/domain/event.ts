/** The person behind the frog: the one name shown in public. */
export const HOST_NAME = "Francisca Casas";
export const HOST_FIRST_NAME = "Francisca";

export const MAX_NAME = 120;
export const MAX_PLACE = 120;
export const MAX_LINK = 500;
/** Longest image accepted, as base64. The browser shrinks it well below this before sending. */
export const MAX_IMAGE = 1_500_000;

/** A networking event as every screen shows it. */
export interface EventView {
  id: number;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, or empty when it is not known. */
  time: string;
  online: boolean;
  /** City or venue; empty for online events. */
  place: string;
  link: string;
  /** URL of the image, or null when the event has none. */
  image: string | null;
  /** The host goes: the event gets the frog. */
  hostGoing: boolean;
  /** People of the community who go, the host included. */
  going: number;
}

/** An event for someone signed in, with their own answer. */
export interface MyEventView extends EventView {
  mine: boolean;
}

export interface EventFields {
  name: string;
  date: string;
  time: string;
  online: boolean;
  place: string;
  link: string;
  hostGoing: boolean;
}

export type EventField = "name" | "date" | "time" | "place" | "link";
export type EventIssue = "missing" | "invalid" | "past" | "long";
export type EventIssues = Partial<Record<EventField, EventIssue>>;

const isDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** The link people open: only web addresses, so it can never run code. */
const isWebLink = (s: string) => {
  try {
    return ["http:", "https:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Cleans what the owner typed (or whatever a caller sent) and says what is wrong, field by field. */
export function checkEvent(input: unknown, today: string): { fields: EventFields; issues: EventIssues } {
  const raw = (input ?? {}) as Partial<Record<keyof EventFields, unknown>>;
  const online = raw.online === true;
  const fields: EventFields = {
    name: text(raw.name),
    date: text(raw.date),
    time: text(raw.time),
    online,
    place: online ? "" : text(raw.place),
    link: text(raw.link),
    hostGoing: raw.hostGoing === true,
  };
  const issues: EventIssues = {};
  if (!fields.name) issues.name = "missing";
  else if (fields.name.length > MAX_NAME) issues.name = "long";
  if (!fields.date) issues.date = "missing";
  else if (!isDate(fields.date)) issues.date = "invalid";
  else if (fields.date < today) issues.date = "past";
  if (fields.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.time)) issues.time = "invalid";
  if (!online && !fields.place) issues.place = "missing";
  else if (fields.place.length > MAX_PLACE) issues.place = "long";
  if (!fields.link) issues.link = "missing";
  else if (fields.link.length > MAX_LINK) issues.link = "long";
  else if (!isWebLink(fields.link)) issues.link = "invalid";
  return { fields, issues };
}

/** The base64 of a JPEG data URL, or null for anything else (the browser always sends a JPEG). */
export function jpegData(dataUrl: unknown): string | null {
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_IMAGE) return null;
  const data = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl)?.[1];
  // Every JPEG starts with the bytes FF D8 FF, which are "/9j/" in base64.
  return data?.startsWith("/9j/") ? data : null;
}

/** Today in Argentina: an event stays listed until its day is over there. */
export const eventsToday = (now = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { ...options, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** "jueves 21 de enero" */
export const dayLabel = (date: string) =>
  isDate(date) ? format(date, { weekday: "long", day: "numeric", month: "long" }).replace(",", "") : "";

/** "Jueves 21 de enero, 19:00" */
export const whenLabel = (e: Pick<EventView, "date" | "time">) => {
  const day = dayLabel(e.date);
  return [day.charAt(0).toUpperCase() + day.slice(1), e.time].filter(Boolean).join(", ");
};

/** Day number and month of the card shown when there is no image. */
export const dateParts = (date: string) =>
  isDate(date) ? { day: String(Number(date.slice(8))), month: format(date, { month: "long" }) } : null;

/** People come from several countries, so an online event says whose time it is. */
export const whereLabel = (e: Pick<EventView, "online" | "place" | "time">) =>
  e.online ? (e.time ? "Online, hora de Argentina" : "Online") : e.place;

/** "Van 13 personas de Somos Deploy"; nothing while nobody goes. */
export const goingLabel = (n: number) => (n ? `${n === 1 ? "Va" : "Van"} ${n} ${n === 1 ? "persona" : "personas"} de Somos Deploy` : "");

/** The banner's line about who goes to the next event. */
export function companyLabel(e: Pick<EventView, "hostGoing" | "going">): string {
  if (e.hostGoing) return e.going > 1 ? `Va ${HOST_FIRST_NAME} y ${e.going - 1} más de la comunidad.` : `Va ${HOST_FIRST_NAME}.`;
  return e.going ? `${e.going === 1 ? "Va" : "Van"} ${e.going} de la comunidad.` : "";
}
