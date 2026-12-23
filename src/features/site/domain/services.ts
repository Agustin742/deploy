import { EVENTS_PATH } from "@/features/events/domain/paths";
import { PLANS_PATH } from "@/features/payments/domain/paths";
import type { SkinTone } from "./tones";

export interface SiteService {
  id: "business" | "team" | "career" | "yourself";
  name: string;
  path: string;
  /** Colour of the skin that opens the page. */
  tone: SkinTone;
}

/** The four services, in the order the home shows them. */
export const SITE_SERVICES: readonly SiteService[] = [
  { id: "business", name: "Deploy Your Business", path: "/negocios", tone: "lime" },
  { id: "team", name: "Deploy Your Team", path: "/equipos-ia", tone: "pale" },
  { id: "career", name: "Deploy Your Career", path: "/empleo", tone: "blue" },
  { id: "yourself", name: "Deploy Yourself", path: "/personal", tone: "coral" },
];

export const HOME_PATH = "/";

/** Skin of the page a path leads to, or `null` when the path is not part of the site. */
export function toneOfPath(path: string): SkinTone | null {
  if (path === HOME_PATH || path === EVENTS_PATH || path === PLANS_PATH) return "blue";
  return SITE_SERVICES.find((service) => service.path === path)?.tone ?? null;
}
