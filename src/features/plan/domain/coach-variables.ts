import { VARS } from "./indicators";

/**
 * Variables a companion adds for their own members, next to the program's base ones (P12). An admin's
 * list reaches only the members they follow; the owners' list, the members with no admin. They have no
 * automatic indicators: they are areas to link objectives to.
 */
export interface CoachVariable {
  id: number;
  name: string;
}

export type CoachVariableError = "forbidden" | "invalid" | "duplicate" | "too_many" | "failed";
export type CoachVariablesResult = { ok: true; variables: CoachVariable[] } | { ok: false; error: CoachVariableError };

export const MAX_VARIABLE_NAME = 80;
export const MAX_COACH_VARIABLES = 20;

const clean = (name: string) => name.trim().replace(/\s+/g, " ");
const same = (a: string, b: string) => clean(a).toLocaleLowerCase("es") === clean(b).toLocaleLowerCase("es");

/** The name to store, or why not: a base variable or one in `taken` counts as a duplicate, ignoring case. */
export function validateVariableName(raw: unknown, taken: string[]): string | "invalid" | "duplicate" {
  if (typeof raw !== "string") return "invalid";
  const name = clean(raw);
  if (!name || name.length > MAX_VARIABLE_NAME) return "invalid";
  if ([...VARS.map((v) => v.n), ...taken].some((t) => same(t, name))) return "duplicate";
  return name;
}

/** The area options of an objective: the program's first, then the companion's not already listed. */
export const withCoachVariables = (options: string[], coach: string[]): string[] => [
  ...options,
  ...coach.filter((name) => !options.includes(name)),
];
