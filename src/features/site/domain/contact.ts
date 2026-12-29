import { contactLink, whatsappUrl, type ContactLink } from "@/features/offer/domain/contact";

const ask = (message: string): ContactLink => contactLink(whatsappUrl(message));

/** Where each button of the site leads: a WhatsApp chat that already says what the person wants. */
export const SITE_CONTACT = {
  general: ask("Hola, quiero consultar por Somos Deploy"),
  business: ask("Hola, quiero consultar por Deploy Your Business"),
  handOver: ask("Hola, quiero consultar por algo que hoy hago a mano en mi negocio"),
  events: ask("Hola, vi un evento en la página de Somos Deploy y quiero ir"),
  team: ask("Hola, quiero consultar por formación para mi equipo"),
  yourself: ask("Hola, quiero consultar por Deploy Yourself"),
  academy: ask("Hola, quiero consultar por Deploy Your Career Academy"),
  plans: ask("Hola, quiero consultar por el pago de la plataforma"),
} as const;

export const FRANCISCA_LINKEDIN = contactLink("https://www.linkedin.com/in/founderofdeploy/");
