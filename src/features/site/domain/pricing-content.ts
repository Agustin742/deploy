import { HOME_COUNTRY, PLATFORM_MONTH_ABROAD, SESSION_PRICES } from "@/features/offer/domain/prices";
import { PLANS, SESSION_ACCESS_DAYS, pesos, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseError } from "@/features/payments/domain/purchase-result";

/** Texts of the prices of /empleo and /empleo/academy, and of the window before paying. The amounts come from the payments feature. */

/** Several countries share the page, so the currency goes with the amount. */
export const ars = (amount: number): string => `ARS ${pesos(amount).slice(1)}`;

/** Text with a part that stands out. */
export interface Emphasis {
  before?: string;
  strong: string;
  after?: string;
}

/** One way to pay an option. */
export interface PriceTerms {
  planId: PlanId;
  price: string;
  /** What is charged and when, beside the total. `firstCharge` is the day the free time ends. */
  when: (firstCharge: string) => Emphasis;
  action: string;
}

export interface PriceOption {
  title: string;
  brief: string;
  /** Under the price; the sessions show the price without the discount instead. */
  per: Emphasis | null;
  /** Price without the discount. */
  before?: string;
  terms: PriceTerms;
  /** The same plan paid once a year. */
  yearly?: PriceTerms;
  gives: readonly string[];
  lacks: readonly string[];
}

const freeFirst = (firstCharge: string): Emphasis => ({
  strong: "Hoy no pagás nada.",
  after: ` El primer cobro es el ${firstCharge} y después una vez por mes. Cancelás cuando quieras. El tiempo gratis es una sola vez por persona.`,
});

/** Outside Argentina nothing is charged by itself: it is arranged by chat. */
const freeFirstAbroad = (free: string) => (): Emphasis => ({ strong: `Por mes, con ${free}.`, after: " Cancelás cuando quieras." });

const withDots = (amount: number): string => {
  const [whole, decimals] = (Number.isInteger(amount) ? String(amount) : amount.toFixed(2)).split(".");
  return whole.replace(/\B(?=(\d{3})+$)/g, ".") + (decimals ? `,${decimals}` : "");
};

/** Writes in the money of a country an amount of the platform given in Argentine pesos: the plans keep their proportions. */
function moneyOf(country: string): (pesosAmount: number) => string {
  const month = PLATFORM_MONTH_ABROAD[country];
  if (!month) return ars;
  const { amount, before = "", after = "" } = month;
  return (pesosAmount) => `${before}${withDots((amount * pesosAmount) / PLANS.solo.amount)}${after}`;
}

const yearSaving = PLANS["coach-month"].amount * 12 - PLANS["coach-year"].amount;

const sessionPriceIn = (country: string) => SESSION_PRICES.find((price) => price.country === country) ?? SESSION_PRICES[0];

/** What /empleo sells: for whoever works on their own career. */
export function careerOptions(country: string): readonly PriceOption[] {
  const money = moneyOf(country);
  return [
    {
      title: "Acompañamiento estratégico 1:1",
      brief: `Para quienes buscan avanzar con el acompañamiento de un especialista en desarrollo profesional. Incluye ${SESSION_ACCESS_DAYS} días de plataforma.`,
      per: null,
      before: sessionPriceIn(country).base,
      terms: {
        planId: "session",
        price: sessionPriceIn(country).promo,
        when: () => ({ before: "Un solo pago. ", strong: "Cuando se confirma, entrás a la plataforma y elegís el horario." }),
        action: "Pagar la sesión",
      },
      gives: [
        "Sesión individual por videollamada con Francisca, especialista en desarrollo profesional",
        "Metodología fundamentada en psicología conductual",
        "Análisis personalizado de tu situación profesional",
        "Identificación de barreras y oportunidades de desarrollo",
        "Plan de acción adaptado a tus objetivos",
        "Ejercicios de autoconocimiento y actividades entre sesiones",
        "Devolución sobre las actividades acordadas",
        "Seguimiento de tus tareas y postulaciones",
        `Acceso completo a Deploy Your Career durante ${SESSION_ACCESS_DAYS} días`,
        "Acceso a la comunidad y eventos",
      ],
      lacks: [
        "Más sesiones: cada una se paga cuando la pedís",
        "CV, LinkedIn y networking hechos por nosotros: se consultan aparte",
        "Atención psicológica clínica",
        "Una promesa de empleo: te acompañamos, no lo garantizamos",
      ],
    },
    {
      title: "Gestión autónoma",
      brief: "Para quienes prefieren gestionar su desarrollo profesional de manera independiente.",
      per: { before: "por mes, ", strong: "7 días gratis" },
      terms: { planId: "solo", price: money(PLANS.solo.amount), when: paidHere(country) ? freeFirst : freeFirstAbroad("7 días gratis"), action: "Empezar los 7 días gratis" },
      gives: [
        "Acceso completo a la plataforma",
        "Panel de gestión de postulaciones",
        "Análisis de coincidencia entre tu CV y las ofertas laborales",
        "Generador de CV diseñado para facilitar la lectura por sistemas ATS",
        "Indicadores de progreso y respuestas",
        "Planificación semanal y mensual",
        "Registro de contactos profesionales",
        "Seguimiento de tu actividad en LinkedIn",
        "Organización y preparación de entrevistas",
        "Acceso a la comunidad y eventos",
      ],
      lacks: ["Sesiones con Francisca: sumalas cuando necesites orientación especializada, se pagan aparte", "Tareas y seguimiento de una persona"],
    },
  ];
}

/** The training of Deploy Your Career Academy. */
export function trainingOption(country: string): PriceOption {
  const money = moneyOf(country);
  const instalments = `hasta ${PLANS.training.instalments} cuotas`;
  return {
    title: "La formación",
    brief: "Para aprender a acompañar carreras: nueve módulos, práctica y un año de la plataforma para coaches.",
    per: paidHere(country) ? { before: "por persona, ", strong: instalments } : { strong: "por persona" },
    terms: {
      planId: "training",
      price: money(PLANS.training.amount),
      when: () => ({ before: paidHere(country) ? `Un solo pago, en ${instalments}. ` : "Un solo pago. ", strong: "Cuando se confirma, entrás como coach." }),
      action: "Pagar la formación",
    },
    gives: [
      "Nueve módulos y una práctica profesional aplicada",
      "La metodología Deploy Your Career, con ejercicios y casos",
      "Herramientas de diagnóstico, posicionamiento y planificación profesional",
      "Marketing, desarrollo de negocio, inteligencia artificial y automatización",
      "Un año de la plataforma para coaches, desde que pagás, para vos y hasta 10 clientes",
    ],
    lacks: [
      "El día exacto de inicio, en la primera semana de febrero de 2027: te escribimos para confirmarlo",
      "Una habilitación profesional oficial",
      "El paso automático a coach si ya usás la plataforma como cliente: lo hacemos nosotros",
      `El segundo año de plataforma: sigue a ${money(PLANS["coach-month"].amount)} por mes`,
      "Clientes: los traés vos",
    ],
  };
}

/** What /empleo/academy sells: for whoever accompanies the careers of others, or wants to learn how. */
export function academyOptions(country: string): readonly PriceOption[] {
  const money = moneyOf(country);
  return [
    trainingOption(country),
    {
      title: "Solo la plataforma",
      brief: "Para quienes ya acompañan a otros y buscan dónde organizarlo: para vos y hasta 10 clientes.",
      per: { before: "por mes, ", strong: "el primero gratis" },
      terms: { planId: "coach-month", price: money(PLANS["coach-month"].amount), when: paidHere(country) ? freeFirst : freeFirstAbroad("el primero gratis"), action: "Empezar el mes gratis" },
      yearly: {
        planId: "coach-year",
        price: money(PLANS["coach-year"].amount),
        when: () => ({ strong: "Un solo pago por un año", after: `, ${money(yearSaving)} menos que mes a mes. No se renueva solo.` }),
        action: "Pagar el año",
      },
      gives: [
        "Acceso para vos y hasta 10 clientes, incluido en tu pago",
        "Las postulaciones y el avance de cada cliente",
        "Tareas con pasos para dejarles después de cada sesión",
        "Agenda conectada a tu Google Calendar, con videollamada",
        "Ves solo a tus clientes, y ellos solo a vos",
      ],
      lacks: ["La formación en la metodología de Deploy: se paga aparte", "Clientes: los traés vos", "El cobro a tus clientes: lo manejás por tu lado"],
    },
  ];
}

/** Mercado Pago charges in pesos to accounts of Argentina; elsewhere it is arranged by chat. */
export const paidHere = (country: string): boolean => country === HOME_COUNTRY;

export const PRICING = {
  title: "Precios",
  perSession: "por sesión, sin descuento",
  open: "Ver qué incluye",
  openToPay: "Ver qué incluye y pagar",
};

export const PAYMENT = {
  gives: "Qué incluye",
  lacks: "Qué no incluye",
  close: "Cerrar",
  period: "Cómo querés pagar",
  monthly: "Por mes",
  yearly: "Por año",
  email: "Tu email",
  emailHint: "Con este email vas a entrar a la plataforma.",
  payerEmail: "El email de tu cuenta de Mercado Pago",
  payerHint: "Si no es el de la cuenta con la que pagás, Mercado Pago lo rechaza.",
  submitting: "Abriendo Mercado Pago…",
  note: "Seguís en la página de Mercado Pago. No vemos los datos de tu tarjeta.",
  abroad: "Desde tu país lo coordinamos por WhatsApp: te pasamos cómo pagar y te habilitamos la entrada.",
  write: "Escribinos por WhatsApp",
};

/** What happened and what to do about it. `help` adds the link to write to us. */
export const PURCHASE_ERRORS: Record<PurchaseError, { text: string; help?: true }> = {
  invalid_email: { text: "Revisá el email para entrar: parece incompleto." },
  invalid_payer_email: { text: "Revisá el email de Mercado Pago: parece incompleto." },
  already_enabled: { text: "Ese email ya está habilitado, no hace falta que pagues. Si no podés entrar, escribinos.", help: true },
  other_role: { text: "Ese email ya se usó con otro tipo de acceso. Escribinos antes de pagar, así lo cambiamos.", help: true },
  other_coach: { text: "Ese email ya tiene su coach en la plataforma. La sesión se la pedís y se la pagás directamente a esa persona." },
  coach_ended: { text: "El acceso de tu coach terminó y el tuyo también. Escribinos antes de pagar, así te habilitamos para seguir por tu cuenta.", help: true },
  subscription_running: { text: "Ese email ya tiene una suscripción en curso. Si querés cambiarla, escribinos.", help: true },
  time_left: { text: "Ese email todavía tiene acceso. Suscribite cuando termine, así no pagás dos veces el mismo tiempo." },
  too_many: { text: "Hubo muchos intentos seguidos. Probá más tarde o escribinos.", help: true },
  unavailable: { text: "Todavía no podemos cobrar desde acá. Escribinos y lo resolvemos.", help: true },
  failed: { text: "No pudimos abrir Mercado Pago. No se cobró nada: probá de nuevo en un rato." },
};

export type ReturnKind = "done" | "session" | "training" | "pending" | "refused";

/** What Mercado Pago says in the address when it sends the buyer back. Only for the text: it proves nothing. */
export function returnKind(plan: string | undefined, status: string | undefined): ReturnKind {
  if (status === "rejected" || status === "null" || status === "cancelled") return "refused";
  if (status === "pending" || status === "in_process") return "pending";
  return plan === "training" || plan === "session" ? plan : "done";
}

export const RETURN_TEXTS: Record<ReturnKind, { title: string; lead: string; action: "enter" | "retry" | "write" }> = {
  done: {
    title: "Listo, ya podés entrar.",
    lead: "Tu acceso ya está activo.",
    action: "enter",
  },
  session: {
    title: "Listo, ya podés elegir el horario.",
    lead: "Entrá y elegí el día y la hora en la Agenda.",
    action: "enter",
  },
  training: {
    title: "Listo, ya podés entrar.",
    lead: "Te escribimos al email que nos dejaste para coordinar la formación. Si ya usabas la plataforma como cliente, te pasamos a coach nosotros.",
    action: "enter",
  },
  pending: {
    title: "Tu pago está en proceso.",
    lead: "Cuando Mercado Pago lo confirme, vas a poder entrar con el email que nos dejaste. No hace falta que pagues de nuevo.",
    action: "write",
  },
  refused: {
    title: "El pago no se hizo.",
    lead: "No te cobramos nada. Podés probar de nuevo, con otra tarjeta o con dinero en cuenta.",
    action: "retry",
  },
};

/** While Mercado Pago is asked about the payment. */
export const RETURN_CONFIRMING = { title: "Estamos confirmando tu pago.", lead: "Tarda unos segundos. No cierres esta página." };

/** The email has to be proven first: only its owner can open the account. */
export const returnMailed = (email: string) => ({
  title: "Te mandamos un link para entrar.",
  lead: `Para comprobar que ${email} es tuyo, abrí el mensaje que te acaba de llegar y entrá desde ahí.`,
});

export const RETURN_ENTER_FAILED = "No pudimos abrir tu cuenta. Probá de nuevo en un rato.";

export const RETURN_ACTIONS = { enter: "Entrar a la plataforma", entering: "Entrando…", retry: "Volver a los precios", write: "Escribinos por WhatsApp" };
