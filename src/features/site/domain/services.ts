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

/** The other half of Deploy Your Career: for whoever wants to accompany the careers of others. */
export const ACADEMY = {
  name: "Deploy Your Career Academy",
  shortName: "Academy",
  path: "/empleo/academy",
  want: "Quiero acompañar la carrera de otros",
};

/** The two ways inside Deploy Your Career, with who each one is for. */
export const CAREER_BRANCHES = [
  { name: "Your Career", path: "/empleo", aim: "Para tu propia carrera" },
  { name: ACADEMY.shortName, path: ACADEMY.path, aim: "Para acompañar a otros" },
] as const;

/** The order of the menu, where the name goes without "Deploy". */
export const MENU_SERVICES = (["career", "business", "yourself"] as const).map((id) => {
  const service = SITE_SERVICES.find((one) => one.id === id)!;
  return { ...service, shortName: service.name.replace("Deploy ", "") };
});

export const HOME_PATH = "/";
/** Section of the home with the price of every service. Its old "#precios" already leads to /empleo. */
export const PRICES_ID = "cuanto-cuesta";
export const ALL_PRICES_HREF = `${HOME_PATH}#${PRICES_ID}`;
