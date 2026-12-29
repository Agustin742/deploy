import { PROMO_DISCOUNT } from "@/features/offer/domain/prices";
import { SESSION_ACCESS_DAYS } from "@/features/payments/domain/plans";

/** Texts of /empleo. */

export const CAREER_SERVICE_NAME = "Deploy Your Career";

export const CAREER_HERO = {
  title: "Tu carrera merece una estrategia.",
  lead: "Un especialista te acompaña a encontrar trabajo o a crecer en el tuyo, con psicología aplicada y tecnología propia.",
  action: "Escribinos por WhatsApp",
  signIn: "Ya tengo cuenta",
};

export const CAREER_COMPANION = {
  title: "Tecnología para avanzar. Criterio humano para decidir.",
  paragraphs: [
    "Combinamos el acompañamiento de un especialista en desarrollo profesional con nuestro propio software de gestión de carrera.",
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
        "Analizamos cómo tus decisiones, comportamientos y contexto influyen en tu desarrollo profesional. A partir de la psicología conductual, diseñamos intervenciones estratégicas que favorezcan la adquisición de habilidades y el avance hacia tus objetivos.",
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
  title: "Tu próximo movimiento profesional empieza por conocerte",
  lead: "Un proceso de autoconocimiento y desarrollo profesional que integra psicología conductual, empleabilidad y tecnología.",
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
      title: "Estrategia de carrera",
      detail:
        "Integramos lo trabajado en un plan de acción con objetivos, prioridades, indicadores de progreso y próximos movimientos profesionales.",
    },
  ] satisfies (CareerStep & { result?: string })[],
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
  close: "Usala de manera independiente o potenciá tu experiencia con el acompañamiento de un especialista.",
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
      word: "LinkedIn Positioning",
      detail: "Optimización de tu perfil y diseño de una estrategia de posicionamiento profesional.",
    },
    {
      word: "Strategic Networking",
      detail: "Construcción de relaciones profesionales y estrategias de acercamiento a empresas y oportunidades.",
    },
    {
      word: "Interview Training",
      detail: "Simulación de entrevistas, entrenamiento comunicacional y devolución personalizada.",
    },
  ] satisfies ExtraService[],
};

export const CAREER_CALL = {
  title: "Agendá tu llamada gratis",
  lead: "Nos contás en qué momento de tu carrera estás y vemos cómo podemos acompañarte.",
  action: "Agendar la llamada",
  message: "Hola, quiero agendar mi llamada gratis de Deploy Your Career",
};

export const CAREER_QUESTIONS = [
  {
    question: "¿Cómo consigo acceso?",
    answer:
      "Elegís una opción en Precios y pagás con Mercado Pago. Apenas se confirma el pago, tu email queda habilitado y entrás con Google o con un link que te llega por email. Si estás fuera de Argentina, lo coordinamos por WhatsApp.",
  },
  {
    question: "¿Cómo entro a la herramienta?",
    answer:
      "Entrás con tu cuenta de Google o con un link por email, sin contraseñas que recordar. Solo pueden entrar los emails que habilitamos, así que usá el mismo que dejaste al pagar o que nos pasaste por WhatsApp.",
  },
  {
    question: "¿Cuánto cuesta?",
    answer: `Se paga por sesión con tu mentor/a, y el precio depende de tu país. Ahora hay una promoción por tiempo limitado con ${PROMO_DISCOUNT}% de descuento en cada sesión, y la herramienta viene incluida. Si preferís usarla por tu cuenta, sin sesiones, se paga por mes. En Precios ves cada opción y qué incluye.`,
  },
  {
    question: "¿Cómo es el acompañamiento?",
    answer:
      "Agendás sesiones con tu mentor/a desde la Agenda. Después de cada sesión te deja tareas en la herramienta y sigue tus postulaciones, así sabe cuándo escribirte o ayudarte.",
  },
  {
    question: "¿Cuánto dura el acceso?",
    answer:
      `Cada sesión que pagás te da ${SESSION_ACCESS_DAYS} días de la herramienta, y cada sesión nueva suma otros ${SESSION_ACCESS_DAYS}. Si la usás por tu cuenta, el acceso sigue mientras la suscripción esté al día, y la cancelás cuando quieras.`,
  },
  {
    question: "¿Qué puedo hacer con la herramienta?",
    answer:
      "Cargás tus postulaciones, mirás tus tableros con estados y respuestas por mes, armás tu plan y llevás un registro de tu búsqueda diaria. Todo queda en un solo lugar, ordenado.",
  },
  {
    question: "¿Garantizan que voy a conseguir trabajo?",
    answer:
      "No. La herramienta te ayuda a organizar tu búsqueda, pero no garantiza empleo ni resultados. Las decisiones sobre a qué te postulás y cómo seguís son tuyas.",
  },
  {
    question: "¿Dónde se guardan mis datos?",
    answer:
      "Tus datos se guardan en tu cuenta. Además, desde la app podés exportarlos como un archivo de respaldo para tenerlos también por tu lado.",
  },
  {
    question: "¿Qué significa el porcentaje de coincidencia?",
    answer:
      "Es una estimación local y orientativa de cuánto se parece tu CV a la oferta que cargaste. Sirve como una referencia para priorizar; no es un resultado oficial ni una promesa sobre el proceso.",
  },
  {
    question: "¿Cómo funciona el informe con IA?",
    answer:
      "Es opcional. La herramienta te arma un prompt que copiás y pegás en la IA que prefieras. En ese prompt, los datos de contacto de tu CV van tapados.",
  },
  {
    question: "¿Los servicios adicionales están incluidos?",
    answer:
      "No, se consultan aparte. Escribinos por WhatsApp y contanos cuál te interesa.",
  },
  {
    question: "¿Para quién es?",
    answer: "Para cualquier persona de Latinoamérica que esté buscando trabajo, de cualquier rubro y en cualquier etapa de su carrera.",
  },
];

export const CAREER_CLOSING = {
  title: "Empezá a ordenar tu búsqueda",
  lead: "Escribinos: coordinamos tu primera sesión con tu mentor/a y te damos acceso a la herramienta.",
  action: "Escribinos por WhatsApp",
  legalNote: "Te ayudamos a organizar tu búsqueda laboral, pero no garantizamos empleo ni resultados.",
};
