import type { ContactLink } from "@/features/offer/domain/contact";
import { FRANCISCA_LINKEDIN } from "./contact";

/** The two people of Somos Deploy. Every page that introduces them starts from here and adds its own description. */

export interface PersonFact {
  /** A figure or a short word, shown large: up to eight letters fit in the spot. */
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
    { value: "Por qué", label: "lo pregunta antes de escribir una línea de código" },
    { value: "Simple", label: "si cuesta explicarlo, todavía no está resuelto" },
    { value: "Criterio", label: "la IA propone, él revisa y decide" },
  ],
  profile: null,
};

const FINAL_FIGURE = /\d[\d.]*$/;

export const isFigure = (value: string): boolean => FINAL_FIGURE.test(value);

/** The value part of the way through its count. Only what ends in a figure counts: words stay as they are. */
export const countedValue = (value: string, progress: number): string =>
  value.replace(FINAL_FIGURE, (figure) =>
    String(Math.round(Number(figure.replaceAll(".", "")) * progress)).replace(/\B(?=(\d{3})+$)/g, "."),
  );
