import { FRANCISCA_LINKEDIN } from "./contact";

/** Texts of /equipos-ia. Pieces marked as draft are still to be confirmed and must never reach production. */

export const TEAM_HERO = {
  serviceName: "Deploy Your Team",
  title: "Formación para equipos que empezaron a usar IA.",
  lead: "Trabajamos cómo se comunican, con qué criterio deciden y cómo se reparten el trabajo. La dan una psicóloga que también es recruiter IT y un AI engineer.",
  action: "Pedí una reunión",
  note: "La propuesta se arma para cada equipo.",
};

/** What the opening shows once the dark spots have come together. */
export const TEAM_OPENING = {
  title: "Que el equipo acuerde cómo usarla",
  lead: "Una persona le pide todo a la IA, otra no la toca y nadie lo dice. Lo hablamos con el grupo y salimos con acuerdos que todos conocen.",
};

export const TEAM_TOPICS = {
  title: "Qué trabajamos",
  draft: "Borrador: temas y formato a confirmar",
  topics: [
    {
      title: "Comunicación",
      description: "Pedir ayuda a tiempo, decir que algo no salió y avisar cuándo una parte la hizo la IA.",
    },
    {
      title: "Criterio",
      description:
        "Revisar lo que devuelve antes de usarlo. Saber cuándo sirve, cuándo no y quién responde por el resultado.",
    },
    {
      title: "Equipo",
      description:
        "Quién hace qué ahora que parte del trabajo cambió. También hay lugar para hablar del miedo a ser reemplazado.",
    },
  ],
};

export const TEAM_HOW = {
  title: "Cómo se arma",
  paragraphs: [
    "Nos reunimos con quien coordina el equipo y escuchamos qué está pasando.",
    "Te mandamos una propuesta con los temas, la cantidad de encuentros y el precio.",
    "Trabajamos con el grupo sobre situaciones de su propio trabajo.",
  ],
};

export const TEAM_PEOPLE = {
  title: "Quiénes la dan",
  photoSlot: "Acá va la foto",
  people: [
    {
      name: ["Francisca", "Casas"],
      description:
        "Psicóloga, recruiter IT y coach laboral. Acompañó a más de 200 profesionales. Trabaja la parte de las personas: cómo se hablan, cómo deciden y qué les da miedo.",
      image: "/site/skin-blue-tall.webp",
      profile: { link: FRANCISCA_LINKEDIN, label: "Ver su LinkedIn" },
    },
    {
      name: ["Agustín", "Tabarcache"],
      description:
        "AI engineer. Hace el software de Deploy y trabaja con IA todos los días. Trabaja la parte técnica: qué hace bien, dónde se equivoca y cómo revisar lo que devuelve. [Texto a completar]",
      image: "/site/skin-lime-tall.webp",
      profile: null,
    },
  ],
};

export const TEAM_QUESTIONS = [
  {
    question: "¿Cuánto cuesta?",
    answer:
      "Depende de cuántas personas son, los temas y la cantidad de encuentros. Después de la reunión te mandamos una propuesta con el precio.",
  },
  {
    question: "¿Tienen que saber usar IA?",
    answer:
      "No. En un mismo equipo suele haber gente que la usa todos los días y gente que no la probó. Trabajamos con las dos.",
  },
  {
    question: "¿Es solo para empresas grandes?",
    answer: "No. Puede ser una empresa, un área o un grupo chico que trabaja junto.",
  },
  {
    question: "¿Es terapia de grupo?",
    answer:
      "No. Es una formación sobre cómo trabajan juntos. Una de las personas que la dan es psicóloga, pero no es un tratamiento.",
  },
  {
    question: "¿También hacen software?",
    answer: "Sí. Si una parte del problema se resuelve con un sistema, lo podemos hacer. Se contrata aparte.",
  },
];

export const TEAM_CLOSING = {
  title: "Contanos cómo trabaja tu equipo",
  lead: "Con una reunión alcanza para saber si podemos ayudar y qué temas conviene trabajar.",
};
