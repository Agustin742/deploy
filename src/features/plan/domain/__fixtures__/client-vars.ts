import legacyPlan from "./legacy-plan.json";

/**
 * The legacy goldens predate the client's base variables (P12, 2026-12-12): two names changed and two
 * variables were added after "comunidades". These helpers read a legacy list as it reads now.
 */
export const RENAMED: Record<string, string> = {
  "Red de contactos": "Networking estratégico",
  "Participación en comunidades / publicaciones en LinkedIn":
    "Participación en comunidades / publicaciones en LinkedIn (mín. 3x semana)",
};
const COMUNIDADES = RENAMED["Participación en comunidades / publicaciones en LinkedIn"];

export const renamed = (list: string[]) => list.map((x) => RENAMED[x] ?? x);

/** A full legacy list (ids or names): renamed, with the new variables after "comunidades". */
export const withClientVars = (list: string[]) =>
  renamed(list).flatMap((x) =>
    x === "comunidades"
      ? [x, "tiempo", "mejora"]
      : x === COMUNIDADES
        ? [x, "Gestión del tiempo y rutina", "Mejora continua"]
        : [x],
  );

const FULL_LISTS = [legacyPlan.modsOn.varNames, legacyPlan.modsOff.varNames].map((l) => JSON.stringify(l));

/** Any legacy list of variable names: a full list gains the new variables, a week's selection is only renamed. */
export const asNow = (list: string[]) => (FULL_LISTS.includes(JSON.stringify(list)) ? withClientVars(list) : renamed(list));
