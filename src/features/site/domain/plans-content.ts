import { PLANS, pesos, type PlanId } from "@/features/payments/domain/plans";
import type { PurchaseError } from "@/features/payments/domain/purchase-result";
import type { SectionTone } from "./tones";

/** Texts of /planes. The prices come from the payments feature. */

export { pesos };

export const PLANS_HERO = {
  title: "La plataforma, por tu cuenta.",
  lead: "Elegí para qué la querés y pagá con Mercado Pago. Entrás con tu email apenas se confirma.",
};

export interface PlanPrice {
  planId: PlanId;
  /** Name of the choice, when the option has more than one price. */
  label: string;
  per: string;
  /** What is charged and when. */
  terms: string;
}

export interface PlanOption {
  id: string;
  title: string;
  tone: SectionTone;
  /** Beside the title while the option is closed. */
  summary: string;
  detail: string;
  prices: readonly [PlanPrice, ...PlanPrice[]];
}

const yearSaving = PLANS["coach-month"].amount * 12 - PLANS["coach-year"].amount;

export const PLAN_OPTIONS: readonly PlanOption[] = [
  {
    id: "busco-trabajo",
    title: "Busco trabajo",
    tone: "blue",
    summary: `${pesos(PLANS.solo.amount)} por mes`,
    detail: "Tus postulaciones, tu plan, tus tareas y tu CV en un solo lugar. Sin sesiones con mentor/a.",
    prices: [
      {
        planId: "solo",
        label: "Por mes",
        per: "por mes",
        terms: "Los primeros 7 días son gratis. Después se cobra solo cada mes y podés cancelar cuando quieras.",
      },
    ],
  },
  {
    id: "soy-coach",
    title: "Soy coach",
    tone: "lime",
    summary: `${pesos(PLANS["coach-month"].amount)} por mes`,
    detail: "Seguís la búsqueda de tus clientes y les dejás tareas. Tu pago incluye el acceso de hasta 10 clientes.",
    prices: [
      {
        planId: "coach-month",
        label: "Por mes",
        per: "por mes",
        terms: "El primer mes es gratis. Después se cobra solo cada mes y podés cancelar cuando quieras.",
      },
      {
        planId: "coach-year",
        label: "Por año",
        per: "por un año",
        terms: `Un solo pago, ${pesos(yearSaving)} menos que doce meses sueltos. No se renueva solo.`,
      },
    ],
  },
  {
    id: "quiero-capacitarme",
    title: "Quiero ser coach",
    tone: "coral",
    summary: `${pesos(PLANS.training.amount)} por persona`,
    detail: "La capacitación de Somos Deploy para coaches, con un año de la plataforma incluido.",
    prices: [
      {
        planId: "training",
        label: "Capacitación",
        per: "por persona",
        terms: `Un solo pago, en hasta ${PLANS.training.instalments} cuotas. Después te escribimos para coordinar y habilitar tu acceso.`,
      },
    ],
  },
];

export const PLANS_FORM = {
  email: "Tu email para entrar a la plataforma",
  payerEmail: "El email de tu cuenta de Mercado Pago",
  payerHint: "Tiene que ser el de la cuenta con la que vas a pagar. Si no coincide, Mercado Pago rechaza el pago.",
  submit: "Ir a Mercado Pago",
  submitting: "Abriendo Mercado Pago…",
  note: "Pagás en la página de Mercado Pago, con una cuenta de Argentina. Nosotros no vemos los datos de tu tarjeta.",
  help: "Escribinos por WhatsApp",
};

/** What happened and what to do about it. `help` adds the link to write to us. */
export const PURCHASE_ERRORS: Record<PurchaseError, { text: string; help?: true }> = {
  invalid_email: { text: "Revisá el email para entrar: parece incompleto." },
  invalid_payer_email: { text: "Revisá el email de Mercado Pago: parece incompleto." },
  already_enabled: { text: "Ese email ya está habilitado, no hace falta que pagues. Si no podés entrar, escribinos.", help: true },
  other_role: { text: "Ese email ya se usó con otro tipo de acceso. Escribinos antes de pagar, así lo cambiamos.", help: true },
  other_coach: { text: "Ese email ya tiene su coach en la plataforma. La sesión se la pedís y se la pagás directamente a esa persona." },
  subscription_running: { text: "Ese email ya tiene una suscripción en curso. Si querés cambiarla, escribinos.", help: true },
  time_left: { text: "Ese email todavía tiene acceso. Suscribite cuando termine, así no pagás dos veces el mismo tiempo." },
  too_many: { text: "Hubo muchos intentos con ese email. Probá mañana o escribinos.", help: true },
  unavailable: { text: "Todavía no podemos cobrar desde acá. Escribinos y lo resolvemos.", help: true },
  failed: { text: "No pudimos abrir Mercado Pago. No se cobró nada: probá de nuevo en un rato." },
};

export const PLANS_CLOSING = {
  title: "¿Preferís que te acompañemos?",
  lead: "Con las sesiones de Deploy Your Career la plataforma viene incluida, no la pagás aparte.",
  action: "Ver el acompañamiento",
};

export type ReturnKind = "done" | "training" | "pending" | "refused";

/** What Mercado Pago says in the address when it sends the buyer back. Only for the text: it proves nothing. */
export function returnKind(plan: string | undefined, status: string | undefined): ReturnKind {
  if (status === "rejected" || status === "null" || status === "cancelled") return "refused";
  if (status === "pending" || status === "in_process") return "pending";
  return plan === "training" ? "training" : "done";
}

export const RETURN_TEXTS: Record<ReturnKind, { title: string; lead: string; action: "enter" | "retry" | "write" }> = {
  done: {
    title: "Listo, ya podés entrar.",
    lead: "Entrá con el email que nos dejaste. Si todavía no te reconoce, esperá unos minutos: Mercado Pago nos está avisando.",
    action: "enter",
  },
  training: {
    title: "Listo, recibimos tu pago.",
    lead: "Te escribimos al email que nos dejaste para coordinar la capacitación y habilitar tu acceso.",
    action: "write",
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

export const RETURN_ACTIONS = { enter: "Entrar a la plataforma", retry: "Volver a los planes", write: "Escribinos por WhatsApp" };
