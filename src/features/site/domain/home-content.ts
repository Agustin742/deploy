import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { BUSINESS_PRICE } from "./business-content";
import { AGUSTIN, FRANCISCA } from "./people";
import { trainingOption } from "./pricing-content";
import { ACADEMY, CAREER_BRANCHES, MENU_SERVICES, SITE_SERVICES } from "./services";
import { YOURSELF_PRICE } from "./yourself-content";

/** Texts of the home. */

interface Need {
  id: string;
  /** The need as the first screen and the menu say it, when it is not the title. */
  need?: string;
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
    need: "Tengo nuevos desafíos profesionales",
    title: ["Quiero crecer", "a la altura de", "mis proyectos"],
    thought: "Psicología aplicada a quienes construyen.",
    offer:
      "Acompañamiento individual para desarrollar las habilidades conductuales que necesitás para liderar, afrontar la incertidumbre y sostener el crecimiento de tus proyectos.",
  },
};

/** Each service told from the need that brings people to it. */
export const HOME_WAYS = SITE_SERVICES.map((service) => {
  const need = NEEDS[service.id];
  return { service, ...need, need: need.need ?? need.title.join(" ") };
});

/** The two words of the opening. */
export const HOME_NAME = ["Somos", "Deploy"] as const;

/** The first screen: the slogan, what we do and the way to a chat. */
export const HOME_HERO = {
  title: ["Diseñamos", "nuevas", "posibilidades."] as const,
  lead: "Creamos estrategias personalizadas y soluciones de software a medida para que profesionales y organizaciones puedan crecer con mayor autonomía, aprovechar la tecnología a su favor y dedicar su tiempo a lo que verdaderamente importa.",
  action: "Construyamos tu próximo paso",
};

export const HOME_STATEMENT = {
  lead: "Somos un ecosistema de desarrollo profesional y empresarial que integra las ciencias del comportamiento con la tecnología.",
  paragraphs: [
    "Diseñamos soluciones a medida para quienes quieren construir su propio futuro con mayor autonomía.",
    "Creemos en una forma de trabajar que nos permita potenciar nuestras capacidades y recuperar tiempo para aquello que verdaderamente importa.",
  ],
};

export const HOME_WORK = {
  title: "Qué hacemos",
  items: [
    {
      name: "Acompañamiento estratégico",
      detail:
        "Procesos individuales basados en las ciencias del comportamiento, diseñados para impulsar el desarrollo profesional y fortalecer las habilidades de quienes lideran y construyen proyectos.",
    },
    {
      name: "Formación especializada",
      detail:
        "Experiencias de aprendizaje para profesionales que buscan ampliar sus competencias y equipos que quieren integrar la tecnología con criterio y autonomía.",
    },
    {
      name: "Tecnología a medida",
      detail:
        "Desarrollamos software y automatizaciones adaptadas a tu realidad, para potenciar tus capacidades y liberar tiempo para el trabajo que realmente genera valor.",
    },
  ],
};

export const HOME_METHOD = {
  title: ["Cómo", "trabajamos"] as const,
  steps: [
    {
      name: "Comprendemos",
      detail: "Dedicamos tiempo a conocer tu realidad, comprender tus necesidades y definir hacia dónde querés avanzar.",
    },
    {
      name: "Diseñamos",
      detail: "Construimos una estrategia personalizada, con objetivos claros y soluciones adaptadas a tu contexto.",
    },
    {
      name: "Desarrollamos",
      detail: "Trabajamos junto a vos en la implementación, acompañando el proceso y ajustando la estrategia según tu evolución.",
    },
    {
      name: "Potenciamos tu autonomía",
      detail: "Te brindamos las herramientas y capacidades necesarias para que puedas seguir creciendo con mayor independencia.",
    },
  ],
};

/** What we believe, and how it feels to work with us. */
export const HOME_BELIEFS = [
  {
    name: "Nuestra filosofía",
    title: "Una visión humanista del futuro del trabajo.",
    paragraphs: [
      "Creemos que la tecnología tiene sentido cuando amplía las capacidades humanas y nos permite recuperar autonomía.",
      "Nos interesa comprender cómo trabajás, qué querés construir y qué necesitás resolver. Dedicamos tiempo a conocer tu realidad para desarrollar soluciones que respondan genuinamente a ella.",
      "Trabajamos con personas que asumen la responsabilidad de construir su futuro y entienden que el crecimiento requiere conocimiento y compromiso.",
    ],
  },
  {
    name: "La experiencia Deploy",
    title: "Cada proyecto merece una atención extraordinaria.",
    paragraphs: [
      "Valoramos el tiempo necesario para comprender un problema antes de proponer una solución.",
      "Nuestra forma de trabajar se construye sobre relaciones profesionales cercanas, un profundo compromiso con la calidad y la convicción de que cada persona y cada organización merecen una estrategia propia.",
      "Nos involucramos genuinamente en lo que querés construir.",
    ],
  },
];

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
    {
      ...FRANCISCA,
      role: "Psicóloga conductual y especialista en desarrollo profesional.",
      about: "Diseña estrategias personalizadas para potenciar las capacidades humanas y favorecer la autonomía profesional.",
    },
    {
      ...AGUSTIN,
      role: "AI Engineer y especialista en desarrollo de software.",
      about: "Diseña soluciones personalizadas para potenciar las capacidades tecnológicas y favorecer la autonomía operativa.",
    },
  ],
};

export const HOME_CLOSING = {
  title: "¿Qué querés construir?",
  paragraphs: [
    "Nos gustaría conocer tu visión y comprender qué necesitás para llevarla adelante.",
    "Diseñemos juntos una solución a la altura de tus objetivos.",
  ],
  action: "Conversemos",
};
