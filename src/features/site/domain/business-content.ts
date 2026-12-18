import { FRANCISCA_LINKEDIN } from "./contact";

/** Texts of /negocios. */

export const BUSINESS_HERO = {
  title: "Dejá de ser el cuello de botella de tu empresa.",
  lead: "Ocho semanas, uno a uno, con una psicóloga que también emprende. Destrabás las decisiones que te frenan, te ponés objetivos que cumplís y das los primeros pasos para armar tu equipo.",
  action: "Reservá una llamada gratuita",
  note: "15 minutos para ver si tiene sentido. Cupo de 5 personas por mes.",
};

export const BUSINESS_THOUGHTS = {
  title: "¿Pensás cosas como estas?",
  thoughts: [
    "Nadie lo hace como yo.",
    "Hago muchísimo e igual dudo de si voy bien.",
    "Delego, y después reviso todo yo.",
    "Podría facturar más, pero no tengo tiempo de armar nada.",
    "Mi negocio vive en Instagram y en ningún otro lado.",
  ],
  closing:
    "Cuando todo pasa por una sola persona, la empresa se frena cuando esa persona se frena. Casi nunca es falta de agenda. Es exigencia, perfeccionismo y miedo a perder el control, y eso se puede trabajar.",
};

export const BUSINESS_AUDIENCE = {
  title: "Es para vos si",
  paragraphs: [
    "Tenés un negocio propio con equipo y facturás entre USD 5.000 y 10.000 por mes.",
    "Sabés que podrías facturar más, pero seguís haciendo todo vos.",
    "Querés crecer y todavía no sabés por dónde empezar.",
  ],
};

export const BUSINESS_CHANGE = {
  nowTitle: "Hoy",
  afterTitle: "Después de ocho semanas",
  pairs: [
    {
      now: "Tu negocio depende de vos y se frena cuando vos parás.",
      after: "Objetivos trimestrales que cumplís, y tomadas las decisiones que te trababan.",
    },
    {
      now: "Las decisiones difíciles se acumulan y la duda te agota.",
      after: "Un plan concreto para armar tu equipo: a quién sumar y qué soltar.",
    },
    {
      now: "Tu marca está en un solo canal y no conocés a otros fundadores.",
      after: "Presencia profesional en LinkedIn y una red de otros fundadores.",
    },
  ],
  horizon: [
    "Una empresa no se arma en ocho semanas. Crear tu propia academia o llevar el negocio a otros países queda como horizonte: te vas con el primer paso y un plan para seguir.",
    "No prometemos un número de facturación.",
  ],
};

export interface ProgramSession {
  title: string;
  detail: string;
}

export const BUSINESS_PROGRAM: { title: string; lead: string; sessions: ProgramSession[] } = {
  title: "El programa, sesión a sesión",
  lead: "Seis sesiones individuales de 90 minutos por videollamada, repartidas en ocho semanas. Entre una y otra podés escribir por WhatsApp cuando algo no puede esperar.",
  sessions: [
    {
      title: "Qué decisión te traba",
      detail: "Vemos qué decisiones venís postergando y por qué, con análisis funcional de la conducta.",
    },
    {
      title: "Objetivos que cumplís",
      detail: "OKRs a medida: cuánto querés facturar, qué cambia primero y cómo lo vas a medir.",
    },
    {
      title: "Soltar y armar equipo",
      detail: "Por qué te cuesta delegar y a quién sumar primero. Roles y perfiles con mirada de recruiter.",
    },
    {
      title: "Estructura e inversión",
      detail:
        "Qué conviene armar primero y cómo decidir invertir sin miedo. Si hace falta un contador o un especialista, te derivamos.",
    },
    {
      title: "LinkedIn, red y alianzas",
      detail: "Perfil profesional, primeros contactos, alianzas y ventas más allá de Instagram.",
    },
    {
      title: "Referente de tu rubro y hoja de ruta",
      detail: "Hablar en público, construir tu voz y definir tus próximos 90 días.",
    },
  ],
};

export const BUSINESS_PRICE = {
  currency: "USD",
  amount: "2.000",
  terms: [
    "El programa completo, en 2 o 3 pagos. Cupo de 5 personas por mes.",
    "Si después de la primera sesión sentís que no es para vos, te devolvemos el pago de esa sesión.",
  ],
  afterTitle: "Después, si querés seguir: USD 400 por mes",
  after: "Una sesión de una hora por mes y WhatsApp para consultas cortas. Mínimo de 3 meses.",
};

/** What an owner does by hand, and who does it afterwards: a person, or something we build. */
export const BUSINESS_HAND_OVER = {
  title: "También te ayudamos a soltar esto",
  tasks: [
    {
      task: "Buscar a quién sumar",
      after: "Definimos el rol y el perfil con Francisca, que además de psicóloga es recruiter IT.",
    },
    {
      task: "Vender y contestar todo por Instagram",
      after: "Te armamos un lugar propio donde te compran o reservan, y las respuestas que se repiten salen solas.",
    },
    {
      task: "Confirmar turnos uno por uno",
      after: "Los confirma un sistema. Vos abrís la agenda y ya está armada.",
    },
    {
      task: "Pasar datos de una planilla a otra",
      after: "Lo automatizamos, y vos mirás el resultado.",
    },
  ],
  terms: "Lo vemos con vos y te decimos si conviene. No hace falta que hagas el programa.",
  action: "Contanos qué te gustaría soltar",
};

export const BUSINESS_PEOPLE = {
  title: "Con quiénes trabajás",
  photoSlot: "Acá va la foto",
  people: [
    {
      name: ["Francisca", "Casas"],
      description:
        "Psicóloga, recruiter IT y coach laboral. Da las seis sesiones. Trabaja desde el análisis funcional de la conducta y la terapia de aceptación y compromiso (ACT). Acompañó a más de 200 profesionales. También emprende, y sabe lo que pesa cargar con todo.",
      image: "/site/skin-blue-tall.webp",
      profile: { link: FRANCISCA_LINKEDIN, label: "Ver su LinkedIn" },
    },
    {
      name: ["Agustín", "Tabarcache"],
      description:
        "AI engineer. Hace el software de Deploy. Mira qué tareas te sacan tiempo y arma lo que las resuelve: un lugar propio para vender, respuestas que salen solas o una automatización.",
      image: "/site/skin-lime-tall.webp",
      profile: null,
    },
  ],
};

export const BUSINESS_QUESTIONS = [
  {
    question: "¿Esto es terapia?",
    answer:
      "Es un acompañamiento psicológico aplicado al desarrollo de tu carrera y de tu empresa. No reemplaza una terapia. Si en el camino aparece algo que lo necesita, lo hablamos.",
  },
  {
    question: "¿Me aseguran que voy a facturar más?",
    answer:
      "No. Nadie puede asegurarlo con honestidad. Lo que trabajamos es lo que hoy te frena: objetivos, equipo y visibilidad.",
  },
  {
    question: "¿Y si necesito un contador o ayuda con marketing?",
    answer:
      "Te derivamos a especialistas de confianza y te acompañamos en la decisión: a quién, cuándo y cómo ordenarlo.",
  },
  {
    question: "¿Cuánto tiempo me lleva?",
    answer:
      "Seis sesiones de 90 minutos en ocho semanas, más la tarea corta que dejemos pactada. Si estás muy ocupado, lo ajustamos a tu agenda.",
  },
  { question: "¿Puedo contratar solo el software?", answer: "Sí. No hace falta hacer el programa." },
];

export const BUSINESS_CLOSING = {
  title: "Charlemos 15 minutos",
  lead: "Nos contás cómo está tu negocio hoy y te decimos con sinceridad si el programa es para vos. Sin compromiso.",
};
