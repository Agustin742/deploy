import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { BUSINESS_PRICE } from "./business-content";
import { AGUSTIN, FRANCISCA } from "./people";
import { trainingOption } from "./pricing-content";
import { ACADEMY, CAREER_BRANCHES, MENU_SERVICES, SITE_SERVICES } from "./services";
import { YOURSELF_PRICE } from "./yourself-content";

/** Texts of the home. */

interface Need {
  id: string;
  /** Where the big title breaks. */
  title: readonly string[];
  /** What people say about it. */
  thought: string;
  offer: string;
  /** A service that opens in two: each way with what it gives. */
  branches?: readonly { gives: string; name: string; path: string }[];
}

const NEEDS: Record<(typeof SITE_SERVICES)[number]["id"], Need> = {
  business: {
    id: "tengo-un-negocio",
    title: ["Tengo un", "negocio"],
    thought: "Delego, y después reviso todo yo.",
    offer: "Ocho semanas uno a uno para soltar lo que hoy depende solo de vos, y formación en IA para tu equipo.",
  },
  career: {
    // Links to it were shared before the need was renamed.
    id: "busco-trabajo",
    title: ["Quiero crecer", "en mi carrera"],
    thought: "Sé que puedo más, pero no sé cuál es el próximo paso.",
    offer: "Para conseguir trabajo, cambiar de rumbo o dedicarte a acompañar la carrera de otros.",
    branches: [
      { path: CAREER_BRANCHES[0].path, name: "Deploy Your Career", gives: "Sesiones uno a uno y una plataforma para organizar tu carrera." },
      { path: ACADEMY.path, name: ACADEMY.shortName, gives: "Una formación y una plataforma para acompañar a otros." },
    ],
  },
  yourself: {
    // Links to it were shared before the need was renamed.
    id: "quiero-cambiar",
    title: ["Quiero", "conocerme", "mejor"],
    thought: "Sé lo que tengo que hacer y no lo hago.",
    offer: "Cuatro sesiones uno a uno con una psicóloga, por videollamada.",
  },
};

/** Each service told from the need that brings people to it. */
export const HOME_WAYS = SITE_SERVICES.map((service) => ({ service, ...NEEDS[service.id] }));

export const HOME_NAME = { title: ["Somos", "Deploy"] as const, aside: "Crecer con la tecnología, no contra ella." };

/** The first screen in plain words. */
export const HOME_WHAT = "Psicología laboral y software para personas, equipos y negocios.";

export const HOME_STATEMENT =
  "Somos Deploy es una consultora de psicología laboral y software. Acompañamos a quienes quieren crecer en su carrera, a profesionales que acompañan carreras, a negocios y equipos que están cambiando su forma de trabajar, y a quien quiere trabajar algo personal con una psicóloga.";

export const HOME_WORK = {
  title: "Qué hacemos",
  items: [
    {
      name: "Acompañamiento",
      detail: "Sesiones uno a uno con una psicóloga que también es recruiter IT, con objetivos y tareas.",
    },
    {
      name: "Formación",
      detail: "Para equipos que empezaron a usar IA todos los días y para profesionales que quieren acompañar carreras.",
    },
    {
      name: "Software",
      detail: "Una plataforma para organizar tu carrera, y sistemas a medida para dejar de hacer a mano lo mismo todas las semanas.",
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
    business: { amount: `${BUSINESS_PRICE.currency} ${BUSINESS_PRICE.amount}`, detail: "el programa de ocho semanas; la formación para equipos, a medida", section: "#precio" },
    yourself: { amount: inCountry(YOURSELF_PRICE.prices, country).amount, detail: "las cuatro sesiones", section: "#precio" },
  };
  const training = trainingOption(country);
  const academy = {
    name: ACADEMY.name,
    href: `${ACADEMY.path}#precio`,
    amount: training.terms.price,
    detail: "la formación, con un año de plataforma",
  };
  return MENU_SERVICES.flatMap(({ id, name, path }) => {
    const { section, ...price } = prices[id];
    const row = { name, href: path + section, ...price };
    return id === "career" ? [row, academy] : [row];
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
  lead: "Contanos tu caso y te decimos cuál de los tres caminos te sirve. O si no te sirve ninguno.",
  action: "Escribinos por WhatsApp",
};
