import { contactLink, whatsappUrl, type ContactLink } from "@/features/offer/domain/contact";

const ask = (message: string): ContactLink => contactLink(whatsappUrl(message));

/** Where each button of the site leads: a WhatsApp chat that already says what the person wants. */
export const SITE_CONTACT = {
  general: ask("Hola, quiero consultar por Somos Deploy"),
  business: ask("Hola, quiero consultar por Deploy Your Business"),
  software: ask("Hola, quiero consultar por un software para mi negocio"),
  team: ask("Hola, quiero consultar por formación para mi equipo"),
  yourself: ask("Hola, quiero consultar por Deploy Yourself"),
} as const;

export const FRANCISCA_LINKEDIN = contactLink("https://www.linkedin.com/in/panchirecruiter/");
