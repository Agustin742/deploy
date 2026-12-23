import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { PLANS, SESSION_ACCESS_DAYS, pesos, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseError } from "@/features/payments/domain/purchase-result";

/** Texts of the prices of /empleo and of the window before paying. The amounts come from the payments feature. */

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
  /** Under the price; the sessions show the countries instead. */
  per: Emphasis | null;
  terms: PriceTerms;
  /** The same plan paid once a year. */
  yearly?: PriceTerms;
  gives: readonly string[];
  lacks: readonly string[];
}

export interface PriceGroup {
  /** Who the person is: the first thing they choose. */
  title: string;
  tone: "blue" | "lime";
  options: readonly PriceOption[];
}

const freeFirst = (firstCharge: string): Emphasis => ({
  strong: "Hoy no pagás nada.",
  after: ` El primer cobro es el ${firstCharge} y después una vez por mes. Cancelás cuando quieras. El tiempo gratis es una sola vez por persona.`,
});

const yearSaving = PLANS["coach-month"].amount * 12 - PLANS["coach-year"].amount;

const JOB_SEEKER: PriceGroup = {
  title: "Busco trabajo",
  tone: "blue",
  options: [
    {
      title: "Con Francisca",
      brief: "Una sesión uno a uno, y la plataforma incluida.",
      per: null,
      terms: {
        planId: "session",
        price: ars(PLANS.session.amount),
        when: () => ({ before: "Un solo pago. ", strong: "Cuando se confirma, entrás a la plataforma y elegís el horario." }),
        action: "Pagar la sesión",
      },
      gives: [
        "Una sesión uno a uno con Francisca, por videollamada",
        "Elegís el día y la hora en su agenda",
        "Tareas concretas para después de la sesión",
        "Francisca sigue tus postulaciones y te escribe si te trabás",
        `${SESSION_ACCESS_DAYS} días de la plataforma completa; cada sesión nueva suma otros ${SESSION_ACCESS_DAYS}`,
      ],
      lacks: [
        "Más sesiones: cada una se paga cuando la pedís",
        "CV, LinkedIn y networking hechos por nosotros: se consultan aparte",
        "Una promesa de empleo: te acompañamos, no lo garantizamos",
      ],
    },
    {
      title: "Por mi cuenta",
      brief: "La plataforma completa, sin sesiones.",
      per: { before: "por mes, ", strong: "7 días gratis" },
      terms: { planId: "solo", price: ars(PLANS.solo.amount), when: freeFirst, action: "Empezar los 7 días gratis" },
      gives: [
        "Tus postulaciones, con estados y respuestas por mes",
        "Cuánto coincide tu CV con cada oferta",
        "Tu CV en un PDF que los filtros leen bien",
        "Tu plan de la semana y del mes",
        "Tus contactos y tu actividad en LinkedIn",
        "La comunidad y los eventos",
      ],
      lacks: ["Sesiones con Francisca: podés sumarlas y se pagan aparte", "Tareas y seguimiento de una persona"],
    },
  ],
};

const COACH: PriceGroup = {
  title: "Acompaño a otros",
  tone: "lime",
  options: [
    {
      title: "Ya soy coach",
      brief: "La plataforma para vos y hasta 10 clientes.",
      per: { before: "por mes, ", strong: "el primero gratis" },
      terms: { planId: "coach-month", price: ars(PLANS["coach-month"].amount), when: freeFirst, action: "Empezar el mes gratis" },
      yearly: {
        planId: "coach-year",
        price: ars(PLANS["coach-year"].amount),
        when: () => ({ strong: "Un solo pago por un año", after: `, ${ars(yearSaving)} menos que mes a mes. No se renueva solo.` }),
        action: "Pagar el año",
      },
      gives: [
        "Acceso para vos y hasta 10 clientes, incluido en tu pago",
        "Las postulaciones y el avance de cada cliente",
        "Tareas con pasos para dejarles después de cada sesión",
        "Agenda conectada a tu Google Calendar, con videollamada",
        "Ves solo a tus clientes, y ellos solo a vos",
      ],
      lacks: ["La capacitación en la forma de trabajar de Deploy", "Clientes: los traés vos", "El cobro a tus clientes: lo manejás por tu lado"],
    },
    {
      title: "Quiero aprender",
      brief: "La capacitación de Deploy, con un año de plataforma.",
      per: { before: "por persona, ", strong: `hasta ${PLANS.training.instalments} cuotas` },
      terms: {
        planId: "training",
        price: ars(PLANS.training.amount),
        when: () => ({ before: `Un solo pago, en hasta ${PLANS.training.instalments} cuotas. `, strong: "Cuando se confirma, entrás como coach." }),
        action: "Pagar la capacitación",
      },
      gives: ["La capacitación en la forma de trabajar de Deploy", "Un año de la plataforma para coaches, desde que pagás", "Acceso para hasta 10 clientes durante ese año"],
      lacks: [
        "Las fechas de la capacitación: te escribimos para coordinarlas",
        "El paso automático a coach si ya usás la plataforma como cliente: lo hacemos nosotros",
        `El segundo año de plataforma: sigue a ${ars(PLANS["coach-month"].amount)} por mes`,
        "Clientes: los traés vos",
      ],
    },
  ],
};

export const PRICE_GROUPS: readonly PriceGroup[] = [JOB_SEEKER, COACH];

export interface SessionCountry {
  country: string;
  price: string;
  before: string;
  /** Mercado Pago charges in pesos to accounts of Argentina; elsewhere it is arranged by chat. */
  paidHere: boolean;
}

export const SESSION_COUNTRIES: readonly SessionCountry[] = SESSION_PRICES.map(({ country, base, promo }) => ({
  country,
  price: promo,
  before: base,
  paidHere: country === "Argentina",
}));

export const PRICING = {
  title: "Precios",
  perSession: "por sesión, antes",
  countries: "Elegí tu país",
  open: "Ver qué incluye",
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
    lead: "Te escribimos al email que nos dejaste para coordinar la capacitación. Si ya usabas la plataforma como cliente, te pasamos a coach nosotros.",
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
