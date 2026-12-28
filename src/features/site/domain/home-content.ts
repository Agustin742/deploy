import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { BUSINESS_PRICE } from "./business-content";
import { AGUSTIN, FRANCISCA } from "./people";
import { MENU_SERVICES, SITE_SERVICES } from "./services";
import { YOURSELF_PRICE } from "./yourself-content";

/** Texts of the home. */

interface Need {
  id: string;
  /** In two lines: the opening and the scenes break it there. */
  title: readonly [string, string];
  /** What people say about it. */
  thought: string;
  offer: string;
}

const NEEDS: Record<(typeof SITE_SERVICES)[number]["id"], Need> = {
  business: {
    id: "tengo-un-negocio",
    title: ["Tengo un", "negocio"],
    thought: "Delego, y después reviso todo yo.",
    offer: "Ocho semanas uno a uno para soltar lo que hoy depende solo de vos.",
  },
  team: {
    id: "mi-equipo-usa-ia",
    title: ["Mi equipo", "usa IA"],
    thought: "Tienen miedo de que la IA los reemplace.",
    offer: "Formación en comunicación, criterio y trabajo en equipo.",
  },
  career: {
    id: "busco-trabajo",
    title: ["Busco", "trabajo"],
    thought: "Mando CVs y no me contesta nadie.",
    offer: "Sesiones uno a uno, tu CV, tu LinkedIn y una herramienta para ordenar la búsqueda.",
  },
  yourself: {
    id: "quiero-cambiar",
    title: ["Quiero", "cambiar"],
    thought: "Sé lo que tengo que hacer y no lo hago.",
    offer: "Cuatro sesiones con una psicóloga para algo puntual, del trabajo o de tu vida.",
  },
};

/** Each service told from the need that brings people to it. */
export const HOME_WAYS = SITE_SERVICES.map((service) => ({ service, ...NEEDS[service.id] }));

export const HOME_NAME = { title: ["Somos", "Deploy"] as const, aside: "Crecer con la tecnología, no contra ella." };

/** The first screen in plain words. */
export const HOME_WHAT = "Psicología laboral y software para personas, equipos y negocios.";

export const HOME_STATEMENT =
  "Somos Deploy es una consultora de psicología laboral y software. Acompañamos a personas que buscan empleo, a dueños de negocios, a equipos que están cambiando su forma de trabajar y a quien quiere cambiar algo propio.";

export const HOME_WORK = {
  title: "Qué hacemos",
  items: [
    {
      name: "Acompañamiento",
      detail: "Sesiones uno a uno con una psicóloga que también es recruiter IT, con objetivos y tareas.",
    },
    {
      name: "Formación para equipos",
      detail: "Comunicación, criterio y trabajo en equipo para gente que empezó a usar IA todos los días.",
    },
    {
      name: "Software a medida",
      detail: "Sistemas para dejar de hacer a mano lo mismo todas las semanas.",
    },
  ],
};

export const HOME_METHOD = {
  title: ["Cómo", "trabajamos"] as const,
  steps: [
    { name: "Una charla", detail: "Nos contás qué pasa y te decimos si podemos ayudarte." },
    { name: "Un plan", detail: "Objetivos con fecha y por dónde empezar." },
    { name: "Sesiones", detail: "Con vos o con tu equipo, y tareas entre una y otra." },
    { name: "Soltar tareas", detail: "Si algo te saca horas todas las semanas, vemos cómo hacer para que deje de depender de vos." },
  ],
};

const inCountry = <T extends { country: string }>(prices: readonly T[], country: string): T =>
  prices.find((price) => price.country === country) ?? prices[0];

/** What each service costs in a country, and the page that explains it. */
export function homePrices(country: string) {
  const prices: Record<(typeof SITE_SERVICES)[number]["id"], { amount: string; detail: string; section: string }> = {
    career: { amount: inCountry(SESSION_PRICES, country).promo, detail: "por sesión", section: "#precios" },
    business: { amount: `${BUSINESS_PRICE.currency} ${BUSINESS_PRICE.amount}`, detail: "el programa de ocho semanas", section: "#precio" },
    team: { amount: "A medida", detail: "según las personas y los encuentros", section: "" },
    yourself: { amount: inCountry(YOURSELF_PRICE.prices, country).amount, detail: "las cuatro sesiones", section: "#precio" },
  };
  return MENU_SERVICES.map(({ id, name, path }) => {
    const { section, ...price } = prices[id];
    return { name, href: path + section, ...price };
  });
}

export const HOME_PRICES_TITLE = "Cuánto cuesta";

export const HOME_TEAM = {
  title: "Quiénes somos",
  people: [
    { ...FRANCISCA, about: "Psicóloga, recruiter IT y coach laboral." },
    {
      ...AGUSTIN,
      about:
        "AI engineer. Mira qué te saca tiempo y busca la forma más simple de resolverlo.",
    },
  ],
};

export const HOME_CLOSING = {
  title: "¿No sabés por dónde empezar?",
  lead: "Contanos tu caso y te decimos cuál de los cuatro caminos te sirve. O si no te sirve ninguno.",
  action: "Escribinos por WhatsApp",
};
