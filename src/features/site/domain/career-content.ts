import { PROMO_DISCOUNT } from "@/features/offer/domain/prices";

/** Texts of /empleo. */

export const CAREER_SERVICE_NAME = "Deploy Your Career";

export const CAREER_HERO = {
  title: "Te acompañamos a buscar trabajo.",
  lead: "Sesiones uno a uno con una persona que conoce el mercado y una herramienta para seguir tus postulaciones, tu plan y tus tareas. Para cualquier rubro, en toda Latinoamérica.",
  action: "Escribinos por WhatsApp",
  signIn: "Ya tengo cuenta",
  note: "La primera revisión de tu CV y tu LinkedIn es gratis.",
};

export const CAREER_COMPANION = {
  title: "Una persona te acompaña en cada paso",
  lead: "Tu mentor/a conoce el mercado laboral y sigue tu búsqueda con vos. La herramienta ordena los datos; las decisiones las charlan entre personas.",
};

export interface CareerStep {
  title: string;
  detail: string;
}

export const CAREER_STEPS: readonly CareerStep[] = [
  {
    title: "Agendás una sesión",
    detail:
      "Elegís un horario libre en la agenda de tu mentor/a y lo confirma. Hablan de dónde estás y qué sigue.",
  },
  {
    title: "Te deja tareas concretas",
    detail:
      "Después de la sesión te carga tareas con pasos. Vas tildando cada paso y le mandás lo que te pide.",
  },
  {
    title: "Te sigue de cerca",
    detail:
      "Ve cómo avanzan tus postulaciones y tus tareas. Si pedís ayuda o te quedás sin movimiento, te escribe.",
  },
];

export interface ToolScreen {
  title: string;
  detail: string;
  image: string;
  width: number;
  height: number;
  /** Tilt in degrees of the sheet when it lands on the pile. */
  tilt: number;
}

export const CAREER_TOOL = {
  title: "Toda tu búsqueda en un solo lugar",
  lead: "La herramienta viene incluida con el acompañamiento, por un año.",
  screens: [
    {
      title: "Tareas",
      detail: "Lo que te dejó tu mentor/a, dividido en pasos.",
      image: "/site/tool-tasks.webp",
      width: 938,
      height: 632,
      tilt: -2,
    },
    {
      title: "Cargar",
      detail: "Pegás el link y el texto de la oferta. La coincidencia con tu CV se calcula mientras pegás.",
      image: "/site/tool-add.webp",
      width: 966,
      height: 504,
      tilt: 1.6,
    },
    {
      title: "Resumen",
      detail: "Cuántas postulaciones enviaste este mes, cuántas siguen en curso y cuántas te respondieron.",
      image: "/site/tool-summary.webp",
      width: 966,
      height: 618,
      tilt: -1,
    },
    {
      title: "Pendientes",
      detail:
        "La app te pregunta si te respondieron o cómo te fue en la entrevista. Contestás con un toque y queda al día.",
      image: "/site/tool-pending.webp",
      width: 966,
      height: 620,
      tilt: 2,
    },
  ] satisfies ToolScreen[],
  also: "También arma tu CV en un PDF que los filtros de selección leen bien, lleva tu plan de la semana y del mes, y guarda tus contactos, tu actividad en LinkedIn y lo que preparás para cada entrevista.",
};

export const CAREER_PRICE = {
  title: "Precio por sesión en",
  withoutDiscount: "Precio sin descuento:",
  terms: [
    `Se paga por sesión con tu mentor/a. El ${PROMO_DISCOUNT}% de descuento es por tiempo limitado.`,
    "La herramienta no se paga aparte.",
  ],
  access:
    "Nos escribís por WhatsApp, coordinamos tu primera sesión y habilitamos tu email. Después entrás con Google o con un link que te llega por correo.",
  action: "Pedir acceso por WhatsApp",
};

export interface ExtraService {
  /** Name in the catalogue of the offer, the one the chat asks about. */
  productName: string;
  /** The word that is painted with the skin. */
  word: string;
  detail: string;
}

export const CAREER_EXTRAS = {
  title: "Si necesitás algo puntual",
  lead: "Estos servicios se consultan aparte.",
  action: "Consultar",
  services: [
    {
      productName: "Optimización de CV",
      word: "CV",
      detail:
        "Tu CV redactado para el puesto que buscás, con las palabras clave que buscan los filtros de selección.",
    },
    {
      productName: "Optimización de LinkedIn",
      word: "LinkedIn",
      detail:
        "Un perfil que te encuentren los reclutadores: titular, extracto, experiencia y una estrategia de visibilidad.",
    },
    {
      productName: "Preparación para entrevistas",
      word: "Entrevistas",
      detail: "Practicás con las preguntas frecuentes de tu rubro y te decimos qué mejorar de tus respuestas.",
    },
    {
      productName: "Estrategia de networking",
      word: "Networking",
      detail: "Un plan de contactos, con los mensajes y el seguimiento, para llegar a más oportunidades.",
    },
  ] satisfies ExtraService[],
};

export const CAREER_GIFT = {
  title: "Revisamos gratis tu CV y tu LinkedIn",
  lead: "Una primera mirada para ver qué mejorar, con recomendaciones para empezar.",
  action: "Pedir la revisión",
};

export const CAREER_QUESTIONS = [
  {
    question: "¿Cómo consigo acceso?",
    answer:
      "Nos escribís por WhatsApp y coordinamos con vos. Cuando quedamos de acuerdo, habilitamos tu email. Después entrás con Google o con un link que te llega por email.",
  },
  {
    question: "¿Cómo entro a la herramienta?",
    answer:
      "Entrás con tu cuenta de Google o con un link por email, sin contraseñas que recordar. Solo pueden entrar los emails que habilitamos, así que usá el mismo email que nos pasaste por WhatsApp.",
  },
  {
    question: "¿Cuánto cuesta?",
    answer: `Se paga por sesión con tu mentor/a, y el precio depende de tu país. Ahora hay una promoción por tiempo limitado con ${PROMO_DISCOUNT}% de descuento en cada sesión. La herramienta viene incluida con el acompañamiento.`,
  },
  {
    question: "¿Cómo es el acompañamiento?",
    answer:
      "Agendás sesiones con tu mentor/a desde la Agenda. Después de cada sesión te deja tareas en la herramienta y sigue tus postulaciones, así sabe cuándo escribirte o ayudarte.",
  },
  {
    question: "¿Cuánto dura el acceso?",
    answer:
      "El acceso a la herramienta viene incluido con el acompañamiento y dura un año desde que lo activamos. En ese tiempo podés cargar tus postulaciones, mirar tus tableros y usar el plan y la búsqueda diaria.",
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
      "No, se consultan aparte. Escribinos por WhatsApp desde el botón Consultar del servicio que te interese y lo coordinamos.",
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
