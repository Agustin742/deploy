import type { ContactLink } from "@/features/offer/domain/contact";
import { FRANCISCA_LINKEDIN } from "./contact";

/** The two people of Somos Deploy. Every page that introduces them starts from here and adds its own description. */

export interface PersonFact {
  /** A figure or a short name, shown large. */
  value: string;
  label: string;
}

export interface Person {
  name: readonly [string, string];
  image: string;
  facts: readonly PersonFact[];
  profile: { link: ContactLink; label: string } | null;
}

export const FRANCISCA: Person = {
  name: ["Francisca", "Casas"],
  image: "/site/skin-blue-tall.webp",
  facts: [
    { value: "+200", label: "profesionales acompañados" },
    { value: "IT", label: "recluta para tecnología: conoce el otro lado de la entrevista" },
    { value: "ACT", label: "terapia de aceptación y compromiso, la base de su trabajo" },
  ],
  profile: { link: FRANCISCA_LINKEDIN, label: "Ver su LinkedIn" },
};

export const AGUSTIN: Person = {
  name: ["Agustín", "Tabarcache"],
  image: "/site/skin-lime-tall.webp",
  facts: [
    { value: "606.590", label: "notas mudadas sin perder ninguna" },
    { value: "7.794", label: "usuarios en el campus que renovó" },
    { value: "3D", label: "un aula virtual con tutor de IA, hecha en equipo" },
  ],
  profile: null,
};

const FINAL_FIGURE = /\d[\d.]*$/;

/** The value part of the way through its count. Only what ends in a figure counts: "ACT" and "3D" stay as they are. */
export const countedValue = (value: string, progress: number): string =>
  value.replace(FINAL_FIGURE, (figure) =>
    String(Math.round(Number(figure.replaceAll(".", "")) * progress)).replace(/\B(?=(\d{3})+$)/g, "."),
  );
