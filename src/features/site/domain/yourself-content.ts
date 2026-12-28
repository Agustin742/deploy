/** Texts of /personal. */

export const YOURSELF_SERVICE_NAME = "Deploy Yourself";

export const YOURSELF_HERO = {
  title: "Cuatro sesiones para algo que querés cambiar.",
  lead: "Uno a uno y por videollamada, con una psicóloga. No hace falta que busques trabajo ni que tengas un negocio.",
  action: "Escribinos por WhatsApp",
  note: "Nos contás qué te pasa y te decimos si podemos ayudarte.",
};

/** The four thoughts that open the page. Each one is uncovered by a roll of skin that crosses the screen. */
export const YOURSELF_SAYINGS = [
  "Sé lo que tengo que hacer y no lo hago.",
  "Digo que sí y después me arrepiento.",
  "Si no me va a salir bien, ni empiezo.",
  "Hace meses que doy vueltas con la misma decisión.",
];

export const YOURSELF_METHOD = {
  title: "Cómo lo trabajamos",
  paragraphs: [
    "Con terapia de aceptación y compromiso, que se conoce como ACT.",
    "Miramos qué hacés cuando aparece la duda, el miedo o la exigencia, y a dónde te lleva.",
    "Después probás otra respuesta, en algo chico y de tu vida de todos los días.",
  ],
};

export interface YourselfSession {
  /** The word that names the session, painted with the new skin. */
  word: string;
  detail: string;
  /** Which part of the wide skin picture paints this word, as a percentage. */
  skinShift: number;
}

export const YOURSELF_SESSIONS: { title: string; sessions: YourselfSession[] } = {
  title: "Las cuatro sesiones",
  sessions: [
    {
      word: "Mirar",
      detail: "Elegimos una situación concreta: cuándo aparece, qué hacés ahí y qué te cuesta después.",
      skinShift: 0,
    },
    {
      word: "Elegir",
      detail: "Qué te importa de verdad en eso, y qué harías distinto aunque la duda o la ansiedad sigan ahí.",
      skinShift: 31,
    },
    {
      word: "Probar",
      detail: "Un paso chico en tu semana. Vemos qué pasó y lo ajustamos.",
      skinShift: 62,
    },
    {
      word: "Seguir",
      detail: "Qué cambió, qué falta y cómo seguís por tu cuenta. Si conviene otra cosa, te lo decimos.",
      skinShift: 93,
    },
  ],
};

export const YOURSELF_PRICE = {
  title: "Las cuatro sesiones en",
  note: "Es el valor de las cuatro juntas.",
  /** Four sessions at the price of one in offer/domain/prices.ts, less 10%, rounded. */
  prices: [
    { country: "Argentina", amount: "ARS 270.000" },
    { country: "Chile", amount: "CLP 168.500" },
    { country: "Perú", amount: "S/ 583" },
    { country: "Uruguay", amount: "UYU 6.800" },
    { country: "Colombia", amount: "COP 567.000" },
    { country: "México", amount: "MXN 3.305" },
    { country: "España", amount: "156 €" },
    { country: "Resto de LATAM", amount: "US$162" },
  ],
  terms: "Cuatro sesiones de 50 minutos, en cuatro o cinco semanas, y una tarea corta entre una y otra.",
  nextStep:
    "Nos escribís, vemos si podemos ayudarte y coordinamos la primera sesión. Si necesitás otro tipo de atención, te lo decimos antes de empezar.",
};

export const YOURSELF_PERSON = [
  "Psicóloga, recruiter IT y coach laboral.",
  "Parte del análisis funcional de la conducta: mirar qué hacés, en qué momento y qué te trae después.",
];

export const YOURSELF_QUESTIONS = [
  {
    question: "¿Esto es terapia?",
    answer:
      "Es un trabajo psicológico breve sobre un tema puntual, con herramientas de la terapia ACT. No reemplaza un tratamiento. Si lo que te pasa necesita uno, te lo decimos y te ayudamos a buscarlo.",
  },
  {
    question: "¿Tengo que estar buscando trabajo?",
    answer: "No. Podés venir por algo del trabajo, de tus vínculos o de tu rutina.",
  },
  {
    question: "¿Y si cuatro sesiones no alcanzan?",
    answer: "En la última lo vemos. Podés seguir, hacer una pausa o continuar con otra persona si es lo que conviene.",
  },
  {
    question: "¿Me aseguran un cambio?",
    answer: "No. Te podemos contar cómo trabajamos, pero nadie puede asegurarte un resultado.",
  },
  {
    question: "¿Atienden urgencias?",
    answer:
      "No. Si estás en una crisis o corrés peligro, llamá al servicio de emergencias de tu país o andá a la guardia más cercana.",
  },
];

export const YOURSELF_CLOSING = {
  title: "¿Qué te gustaría cambiar?",
  lead: "Contanos en pocas líneas. Te respondemos si podemos ayudarte y cómo sería.",
};
