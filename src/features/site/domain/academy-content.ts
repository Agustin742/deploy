/** Texts of /empleo/academy. What is not decided yet (exact start day, certificate, real clients) is said as such or left out. */

export const ACADEMY_HERO = {
  /** Written with the skin; on phones it breaks in two. */
  word: ["Aca", "demy"],
  service: "Deploy Your Career",
  title: "Aprendé a acompañar carreras.",
  lead: "Formación online en empleabilidad y desarrollo de carrera: del diagnóstico de un perfil a tu propio servicio.",
  action: "Quiero comenzar mi formación",
  program: "Ver el programa",
};

export const ACADEMY_AUDIENCE = {
  title: "Para quienes ya trabajan con personas",
  paragraphs: [
    "Profesionales de psicología, relaciones laborales, recursos humanos, recruiting, orientación profesional, coaching y disciplinas afines.",
    "Vas a aprender a diagnosticar perfiles, diseñar estrategias de empleabilidad y acompañar procesos de inserción, reinserción y crecimiento laboral.",
  ],
};

export interface AcademyModule {
  title: string;
  detail: string;
}

export const ACADEMY_PROGRAM = {
  title: "Nueve módulos y una práctica",
  modules: [
    {
      title: "El negocio de la empleabilidad",
      detail: "La industria del desarrollo de carrera, el mercado laboral, los roles y nichos, la competencia, los modelos de servicio y la propuesta de valor.",
    },
    {
      title: "Diagnóstico y evaluación de perfiles",
      detail: "Entrevista de diagnóstico, trayectoria, competencias, brechas de habilidades, intereses, motivaciones, seniority y oportunidades de desarrollo.",
    },
    {
      title: "Mercado laboral y empleabilidad",
      detail: "Oferta y demanda, investigación de salarios, tendencias, descripción de puestos, empresas objetivo, mercado oculto e indicadores.",
    },
    {
      title: "Herramientas de posicionamiento profesional",
      detail: "CV y su adaptación a cada oferta, sistemas ATS, LinkedIn, marca personal, portfolio, elevator pitch, networking y referidos.",
    },
    {
      title: "Procesos de selección y entrevistas",
      detail: "La mirada de quien selecciona, entrevistas por competencias y técnicas, método STAR, simulaciones, feedback, negociación y adaptación al empleo.",
    },
    {
      title: "Desarrollo profesional y acompañamiento",
      detail: "Planificación de carrera, transiciones, objetivos SMART y OKR, neurodiversidad, accesibilidad, inclusión, límites del asesoramiento y derivaciones.",
    },
    {
      title: "Tecnología e inteligencia artificial",
      detail: "IA aplicada a la empleabilidad, prompts, automatización, análisis de CV y perfiles, simuladores, seguimiento, ética, sesgos y privacidad.",
    },
    {
      title: "Marketing y desarrollo del negocio",
      detail: "Diseño de servicios y paquetes, marca personal, contenido, captación, ventas consultivas, precios, cobros, fidelización y administración.",
    },
    {
      title: "Metodología Deploy Your Career",
      detail: "Diagnóstico, diseño e implementación de estrategias individuales, seguimiento, indicadores, uso de la plataforma, casos y evaluación.",
    },
  ] satisfies AcademyModule[],
};

export const ACADEMY_PRACTICE = {
  title: "De adquirir conocimientos a construir tu práctica",
  lead: "Integrás lo aprendido con actividades, simulaciones y casos de asesoramiento.",
  items: [
    "Simulás entrevistas de diagnóstico y sesiones de acompañamiento.",
    "Analizás perfiles y diseñás planes individuales de empleabilidad.",
    "Usás la plataforma para organizar actividades, objetivos y seguimiento.",
    "Evaluás estrategias, recibís una devolución y ajustás.",
    "Diseñás tu propio modelo de servicio y tu propuesta de valor.",
  ],
};

export const ACADEMY_PRICE = {
  title: "Precios",
  factsTitle: "Cuándo es la formación",
  facts: [
    { name: "Modalidad", value: "Online y en vivo" },
    { name: "Días", value: "Martes y jueves, de 18:30 a 20:30, hora de Argentina" },
    { name: "Inicio", value: "Primera semana de febrero de 2027" },
  ],
};

export const ACADEMY_QUESTIONS = [
  {
    question: "¿Cuándo empieza?",
    answer: "La primera semana de febrero de 2027. Si te anotás, te escribimos para confirmarte el día exacto. Los encuentros son los martes y jueves, de 18:30 a 20:30, hora de Argentina.",
  },
  {
    question: "Ya acompaño a otros, ¿necesito la formación?",
    answer: "No. Si ya tenés tu forma de trabajar y tus clientes, podés usar solo la plataforma para coaches: el primer mes es gratis, y la cancelás cuando quieras.",
  },
  {
    question: "¿Cómo pago?",
    answer: "En Argentina, desde Precios con Mercado Pago; la formación, en hasta 3 cuotas. Cuando se confirma el pago ya podés entrar a la plataforma, y si te anotaste en la formación te escribimos para confirmarte el día de inicio. Desde otro país lo coordinamos por WhatsApp.",
  },
  {
    question: "¿Cuánto dura el acceso a la plataforma?",
    answer: "Un año desde que pagás la formación, para vos y hasta 10 clientes. Después podés seguir con la suscripción mensual para coaches.",
  },
  {
    question: "¿Me habilita para ejercer?",
    answer: "No es una habilitación profesional oficial. Es una formación para sumar una metodología, herramientas y práctica a lo que ya hacés.",
  },
  {
    question: "¿Me consiguen clientes?",
    answer: "No. Te enseñamos a diseñar tu servicio, darlo a conocer y ponerle precio, pero no garantizamos clientes ni ingresos.",
  },
];

export const ACADEMY_CLOSING = {
  title: "Convertí lo que sabés en oportunidades para otros",
  lead: "Contanos a qué te dedicás y resolvemos tus dudas antes de que te anotes.",
  action: "Escribinos por WhatsApp",
  legalNote: "La formación no equivale a una habilitación profesional oficial y no garantiza clientes ni ingresos.",
};
