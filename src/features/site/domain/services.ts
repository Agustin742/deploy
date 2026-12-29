import type { SkinTone } from "./tones";

export interface SiteService {
  id: "business" | "career" | "yourself";
  name: string;
  path: string;
  /** Colour of the skin that opens the page. */
  tone: SkinTone;
}

/** The three services, in the order the home shows them. */
export const SITE_SERVICES: readonly SiteService[] = [
  { id: "business", name: "Deploy Your Business", path: "/negocios", tone: "lime" },
  { id: "career", name: "Deploy Your Career", path: "/empleo", tone: "blue" },
  { id: "yourself", name: "Deploy Yourself", path: "/personal", tone: "pale" },
];

/** The order of the menu, where the name goes without "Deploy". */
export const MENU_SERVICES = (["career", "business", "yourself"] as const).map((id) => {
  const service = SITE_SERVICES.find((one) => one.id === id)!;
  return { ...service, shortName: service.name.replace("Deploy ", "") };
});

export const HOME_PATH = "/";
/** Section of the home with the price of every service. Its old "#precios" already leads to /empleo. */
export const PRICES_ID = "cuanto-cuesta";
export const ALL_PRICES_HREF = `${HOME_PATH}#${PRICES_ID}`;
