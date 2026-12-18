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

export const BUSINESS_HELP = {
  title: "También te ayudamos con esto",
  items: [
    {
      problem: "No sé a quién sumar",
      help: "Definimos el rol y el perfil con Francisca, que además de psicóloga es recruiter IT.",
    },
    { problem: "Dependo de Instagram", help: "Armamos tu LinkedIn y tus primeros contactos fuera de esa red." },
    { problem: "Pierdo horas en lo mismo", help: "Si una tarea se repite todas las semanas, puede hacerla un sistema." },
  ],
};

export const BUSINESS_SOFTWARE = {
  title: "Software para lo que hoy hacés a mano",
  lead: "Planillas que se copian, turnos que se confirman uno por uno, datos que alguien pasa de un lado a otro. Lo miramos con vos y, si conviene, lo convertimos en un sistema.",
  terms: "Lo podés contratar solo o junto con el programa.",
  action: "Contanos qué hacés a mano",
  imageAlt: "Pantalla de la herramienta de Deploy",
  caption: "La herramienta que hicimos para las personas que acompañamos a buscar trabajo.",
};

export const BUSINESS_PERSON = [
  "Psicóloga, recruiter IT y coach laboral. Acompañó a más de 200 profesionales.",
  "Trabaja desde el análisis funcional de la conducta y la terapia de aceptación y compromiso (ACT). También emprende, y sabe lo que pesa cargar con todo.",
];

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
