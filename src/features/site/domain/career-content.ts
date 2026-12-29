import { PROMO_DISCOUNT } from "@/features/offer/domain/prices";
import { SESSION_ACCESS_DAYS } from "@/features/payments/domain/plans";

/** Texts of /empleo. */

export const CAREER_SERVICE_NAME = "Deploy Your Career";

export const CAREER_HERO = {
  title: "Tu carrera merece una estrategia.",
  lead: "Un especialista en desarrollo profesional te acompaña a encontrar trabajo o a avanzar en tu carrera, con psicología aplicada y una plataforma propia.",
  action: "Agendá tu llamada gratis",
  signIn: "Ya tengo cuenta",
};

export const CAREER_COMPANION = {
  title: "Tecnología para avanzar. Criterio humano para decidir.",
  paragraphs: [
    "Combinamos el acompañamiento de un especialista en desarrollo profesional con nuestra propia plataforma de gestión de carrera.",
    "Analizamos tu contexto, identificamos oportunidades y diseñamos una estrategia personalizada para que cada decisión profesional tenga un propósito.",
  ],
};

export interface CareerStep {
  title: string;
  detail: string;
}

/** How the accompaniment works. */
export const CAREER_STEPS = {
  title: "De la incertidumbre a una estrategia profesional",
  steps: [
    {
      title: "Comprendemos tu punto de partida",
      detail:
        "Analizamos tu trayectoria, tus competencias, tus objetivos, valores, motivaciones y las barreras que pueden estar condicionando tu crecimiento profesional.",
    },
    {
      title: "Diseñamos tu estrategia",
      detail:
        "Con lo que vimos, armamos acciones concretas para que sumes habilidades y avances hacia tus objetivos.",
    },
    {
      title: "Acompañamos tu evolución",
      detail:
        "A través de nuestra plataforma, hacemos seguimiento de tu progreso, identificamos dificultades y ajustamos la estrategia cuando es necesario.",
    },
  ] satisfies CareerStep[],
};

/** What is worked on, stage by stage, and what each one leaves. */
export const CAREER_PATH = {
  title: "Qué trabajamos en las sesiones",
  lead: "Tu próximo movimiento profesional empieza por conocerte. Es un proceso de autoconocimiento y desarrollo que integra psicología conductual, empleabilidad y tecnología.",
  resultLabel: "Resultado:",
  stages: [
    {
      title: "Diagnóstico profesional",
      detail:
        "Comprendemos tu trayectoria, tus objetivos, tu contexto y los patrones de comportamiento que pueden estar facilitando o dificultando tu crecimiento.",
      result: "mapa de situación y prioridades profesionales.",
    },
    {
      title: "Propuesta de valor",
      detail:
        "Identificamos tus competencias, fortalezas, logros y diferenciales para construir una propuesta de valor respaldada por tu experiencia.",
      result: "claridad sobre tu identidad y diferencial profesional.",
    },
    {
      title: "Posicionamiento en LinkedIn",
      detail: "Trabajamos cómo comunicar tu valor, mostrar tu experiencia e identificar oportunidades.",
      result: "lineamientos para posicionar tu perfil.",
    },
    {
      title: "Estrategia de carrera",
      detail:
        "Integramos lo trabajado en un plan de acción con objetivos, prioridades, indicadores de progreso y próximos movimientos profesionales.",
      result: "una hoja de ruta personalizada.",
    },
  ] satisfies (CareerStep & { result: string })[],
  note: "Recomendamos cuatro sesiones, y las adaptamos a lo que necesitás: cada una se paga por separado. Entre una y otra te quedan actividades en la plataforma.",
};

export interface ToolScreen {
  title: string;
  detail: string;
  image: string;
  width: number;
  height: number;
  /** Degrees the sheet lies turned on the pile. */
  tilt: number;
}

export const CAREER_TOOL = {
  title: "Tu centro de operaciones profesionales",
  paragraphs: [
    "Dejá de gestionar tu carrera entre planillas, notas, correos y conversaciones dispersas.",
    "Centralizá tu búsqueda laboral, analizá oportunidades y tomá decisiones con información organizada desde una única plataforma.",
  ],
  screens: [
    {
      title: "Inteligencia de oportunidades",
      detail: "Estimá la coincidencia entre tu perfil y las ofertas laborales.",
      image: "/site/tool-add.webp",
      width: 966,
      height: 504,
      tilt: -2,
    },
    {
      title: "Gestión de postulaciones",
      detail: "Visualizá tus procesos de selección y su evolución.",
      image: "/site/tool-pending.webp",
      width: 966,
      height: 620,
      tilt: 1.6,
    },
    {
      title: "Planificación estratégica",
      detail: "Organizá tus objetivos semanales y mensuales.",
      image: "/site/tool-tasks.webp",
      width: 938,
      height: 632,
      tilt: -1,
    },
    {
      title: "Indicadores de progreso",
      detail: "Comprendé qué está funcionando y qué necesitás ajustar.",
      image: "/site/tool-summary.webp",
      width: 966,
      height: 618,
      tilt: 2,
    },
  ] satisfies ToolScreen[],
  /** What it also does, without a picture. */
  more: [
    { title: "CV profesional", detail: "Generá un documento diseñado para facilitar su lectura por sistemas ATS." },
    { title: "Networking", detail: "Registrá contactos y relaciones profesionales." },
    { title: "Preparación de entrevistas", detail: "Centralizá la información relevante de cada proceso." },
  ] satisfies CareerStep[],
  close: "Usala de manera independiente o potenciá tu experiencia con el acompañamiento de tu especialista.",
  action: "Probá la plataforma gratis durante 7 días",
};

export interface ExtraService {
  /** The name that is painted with the skin. */
  word: string;
  detail: string;
}

export const CAREER_EXTRAS = {
  title: "Servicios especializados de empleabilidad",
  lead: "Para quienes ya tienen claridad sobre sus objetivos y necesitan resolver un aspecto específico de su carrera.",
  action: "Consultar por un servicio",
  asksFor: "los servicios de empleabilidad",
  services: [
    {
      word: "CV estratégico",
      detail: "Redacción y optimización de tu currículum, alineado a tu propuesta de valor y mercado objetivo.",
    },
    {
      word: "Perfil de LinkedIn",
      detail: "Optimización de tu perfil y diseño de una estrategia de posicionamiento profesional.",
    },
    {
      word: "Networking estratégico",
      detail: "Construcción de relaciones profesionales y estrategias de acercamiento a empresas y oportunidades.",
    },
    {
      word: "Práctica de entrevistas",
      detail: "Simulación de entrevistas, entrenamiento comunicacional y devolución personalizada.",
    },
  ] satisfies ExtraService[],
};

export const CAREER_PRICES = {
  title: "Precios",
  others: "¿Acompañás a otras personas o querés aprender a hacerlo?",
  academy: "Conocé Academy",
};

export const CAREER_CALL = {
  title: "Agendá tu llamada gratis",
  lead: "¿No sabés por dónde empezar? Contanos en qué momento de tu carrera estás y qué querés lograr, y vemos qué opción te sirve. Es una charla para orientarte, no reemplaza una sesión.",
  action: "Agendar la llamada",
  message: "Hola, quiero agendar mi llamada gratis de Deploy Your Career",
};

export const CAREER_QUESTIONS = [
  {
    question: "¿Por dónde empiezo?",
    answer:
      "Si querés acompañamiento, por la llamada gratis: nos contás qué necesitás y vemos si te sirve antes de pagar una sesión. Si preferís ir por tu cuenta, podés probar la plataforma 7 días gratis.",
  },
  {
    question: "¿Necesito estar buscando trabajo?",
    answer:
      "No. También podés trabajar tu propuesta de valor, armar una estrategia de carrera o prepararte para un próximo movimiento.",
  },
  {
    question: "¿Cómo pruebo la plataforma gratis?",
    answer:
      "En Precios elegís Gestión autónoma, dejás tu email y el de tu cuenta de Mercado Pago, y autorizás ahí la suscripción. Ese día no pagás nada y ya podés entrar. El primer cobro es a los 7 días: si cancelás antes, no se cobra. La prueba es una sola vez por persona. Si estás fuera de Argentina, la coordinamos por WhatsApp.",
  },
  {
    question: "¿Cómo consigo acceso si quiero una sesión?",
    answer:
      "En Precios elegís Acompañamiento estratégico 1:1 y pagás con Mercado Pago. Apenas se confirma el pago, entrás a la plataforma y elegís el día y la hora. Si estás fuera de Argentina, lo coordinamos por WhatsApp.",
  },
  {
    question: "¿Cómo entro a la plataforma?",
    answer:
      "Con tu cuenta de Google o con un link que te llega por email, sin contraseñas que recordar. Usá el mismo email que dejaste al suscribirte, al pagar o por WhatsApp: es el que queda habilitado.",
  },
  {
    question: "¿Cuánto cuesta?",
    answer: `El acompañamiento se paga por sesión, y el precio depende de tu país. Ahora hay una promoción por tiempo limitado con ${PROMO_DISCOUNT}% de descuento en cada sesión, y la plataforma viene incluida. Si preferís usarla por tu cuenta, sin sesiones, se paga por mes. En Precios ves cada opción y qué incluye.`,
  },
  {
    question: "¿Cómo es el acompañamiento?",
    answer:
      "Tenés sesiones por videollamada con tu especialista en desarrollo profesional, que elegís desde la Agenda. Después de cada una te deja tareas en la plataforma y sigue tu avance, así sabe cuándo escribirte o ayudarte.",
  },
  {
    question: "¿Cuánto dura el acceso?",
    answer:
      `Cada sesión que pagás te da ${SESSION_ACCESS_DAYS} días de la plataforma, y cada sesión nueva suma otros ${SESSION_ACCESS_DAYS}. Si la usás por tu cuenta, el acceso sigue mientras la suscripción esté al día, y la cancelás cuando quieras.`,
  },
  {
    question: "¿Qué puedo hacer con la plataforma?",
    answer:
      "Cargás tus postulaciones, mirás tus tableros con estados y respuestas por mes, armás tu plan y llevás un registro de tu actividad diaria. Todo queda en un solo lugar, ordenado.",
  },
  {
    question: "¿Garantizan que voy a conseguir trabajo?",
    answer:
      "No. Te ayudamos a armar una estrategia y a sostenerla, pero nadie puede asegurarte un empleo ni un resultado. Las decisiones sobre tu carrera son tuyas.",
  },
  {
    question: "¿Dónde se guardan mis datos?",
    answer:
      "En la base de datos de la plataforma, que aloja Hostinger, nuestro proveedor. No los vendemos ni los usamos para publicidad. Podés exportarlos como un archivo de respaldo cuando quieras, y en la política de privacidad está el detalle.",
  },
  {
    question: "¿Qué significa el porcentaje de coincidencia?",
    answer:
      "Es una estimación orientativa de cuánto se parece tu CV a la oferta que cargaste. Sirve como una referencia para priorizar; no es un resultado oficial ni una promesa sobre el proceso.",
  },
  {
    question: "¿Cómo funciona el informe con IA?",
    answer:
      "Es opcional. La plataforma te arma un prompt que copiás y pegás en la IA que prefieras. En ese prompt, los datos de contacto de tu CV van tapados.",
  },
  {
    question: "¿Los servicios especializados están incluidos?",
    answer:
      "No, se consultan aparte. Escribinos por WhatsApp desde el botón Consultar por un servicio y contanos cuál te interesa.",
  },
  {
    question: "¿Para quién es?",
    answer: "Para personas de Latinoamérica y España, de cualquier rubro, que estén buscando trabajo o quieran avanzar en su carrera.",
  },
];

export const CAREER_CLOSING = {
  title: "Elegí por dónde empezar",
  lead: "Con acompañamiento: agendá una llamada gratis y vemos juntos cómo seguir. Por tu cuenta: probá la plataforma 7 días gratis.",
  tryIt: "Probar la plataforma",
  legalNote: "Te acompañamos en tu búsqueda laboral y en tu desarrollo profesional, pero no garantizamos empleo ni resultados.",
};
