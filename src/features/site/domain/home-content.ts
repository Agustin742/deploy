import { SITE_SERVICES } from "./services";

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

export const HOME_NAME = { title: ["Somos", "Deploy"] as const, aside: "El trabajo da trabajo." };

export const HOME_STATEMENT =
  "Somos Deploy es una consultora de psicología laboral y software. Acompañamos a personas que buscan empleo, a dueños de negocios, a equipos que están cambiando su forma de trabajar y a quien quiere cambiar algo propio.";

export const HOME_WORK = {
  title: "Qué hacemos",
  items: [
    {
      name: "Acompañamiento",
      detail: "Sesiones uno a uno con una psicóloga que también es recruiter IT, con objetivos y tareas.",
      image: { src: "/site/skin-blue.webp", width: 1200, height: 800, alt: "" },
    },
    {
      name: "Formación para equipos",
      detail: "Comunicación, criterio y trabajo en equipo para gente que empezó a usar IA todos los días.",
      image: { src: "/site/skin-lime.webp", width: 1200, height: 800, alt: "" },
    },
    {
      name: "Software a medida",
      detail: "Sistemas para dejar de hacer a mano lo mismo todas las semanas.",
      image: { src: "/site/tool.webp", width: 1360, height: 900, alt: "Una herramienta hecha por Deploy" },
    },
  ],
};

export const HOME_METHOD = {
  title: ["Cómo", "trabajamos"] as const,
  steps: [
    { name: "Una charla", detail: "Nos contás qué pasa y te decimos si podemos ayudarte." },
    { name: "Un plan", detail: "Objetivos con fecha y por dónde empezar." },
    { name: "Sesiones", detail: "Con vos o con tu equipo, y tareas entre una y otra." },
    { name: "Software, si hace falta", detail: "Cuando parte del problema se resuelve con un sistema." },
  ],
};

export const HOME_TEAM = {
  title: "Quiénes somos",
  people: [
    {
      name: ["Francisca", "Casas"] as const,
      about: "Psicóloga, recruiter IT y coach laboral. Acompañó a más de 200 profesionales.",
      image: "/site/skin-blue-tall.webp",
    },
    {
      name: ["Agustín", "Tabarcache"] as const,
      about: "Hace el software de Deploy. [Texto a completar]",
      image: "/site/skin-lime-tall.webp",
    },
  ],
};

export const HOME_EVENTS = { title: "Próximos eventos", action: "Ver los eventos" };

export const HOME_CLOSING = {
  title: "¿No sabés por dónde empezar?",
  lead: "Contanos tu caso y te decimos cuál de los cuatro caminos te sirve. O si no te sirve ninguno.",
  action: "Escribinos por WhatsApp",
};
