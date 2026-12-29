/**
 * The first landing had everything on one page. Links to its sections were shared, so each one keeps leading to the
 * same content, now on the job search page.
 */
const SECTIONS = new Map([
  ["#acceso", "/empleo#precios"],
  ["#precios", "/empleo#precios"],
  ["#producto", "/empleo#herramienta"],
  ["#mas-funciones", "/empleo#herramienta"],
  ["#servicios", "/empleo#servicios"],
  ["#preguntas", "/empleo#preguntas"],
  ["#acompanamiento", "/empleo"],
  // The need the home had before the training for teams became part of Deploy Your Business.
  ["#mi-equipo-usa-ia", "/negocios#equipo"],
]);

export const newHomeOf = (hash: string): string | null => SECTIONS.get(hash) ?? null;
