import type { Objetivo } from "@/features/state/domain/types";
import { VARS } from "./indicators";

/**
 * The program's SMART (the psychology variant the client uses): Specific, Meaningful, Adaptive, Realistic,
 * Time-bound. The editor asks one clause at a time; each lights its letter once written. Suggestions are
 * examples to tap, never required.
 */
export type SmartField = "objetivo" | "valor" | "adapt" | "recursos" | "plazo";

export interface SmartStep {
  letter: "S" | "M" | "A" | "R" | "T";
  name: string;
  field: SmartField;
  question: string;
  suggestions: string[];
}

export const SMART_STEPS: readonly SmartStep[] = [
  { letter: "S", name: "Específico", field: "objetivo", question: "¿Qué vas a hacer, concretamente?", suggestions: [] },
  {
    letter: "M",
    name: "Con sentido",
    field: "valor",
    question: "¿Por qué te importa? ¿Qué valor tuyo expresa?",
    suggestions: ["Crecer y aprender", "Estabilidad", "Hacer un trabajo que me guste", "Autonomía", "Aportar a otros"],
  },
  {
    letter: "A",
    name: "Adaptativo",
    field: "adapt",
    question: "¿Cómo te acerca a una mejor vida laboral?",
    suggestions: [
      "Me acerca al puesto que busco",
      "Me da práctica para entrevistas",
      "Amplía mi red",
      "Me hace más visible para quienes contratan",
    ],
  },
  {
    letter: "R",
    name: "Realista",
    field: "recursos",
    question: "¿Con qué contás? Tiempo, energía y apoyos.",
    suggestions: ["30 minutos por día", "2 horas por semana", "La ayuda de mi acompañante", "Las plantillas de la plataforma"],
  },
  { letter: "T", name: "Plazo", field: "plazo", question: "¿Para cuándo?", suggestions: [] },
];

export const smartDone = (o: Pick<Objetivo, SmartField>): boolean[] =>
  SMART_STEPS.map((s) => String(o[s.field] || "").trim() !== "");

/** The step to open: the first clause still empty, or S when the objective is complete. */
export const firstOpenStep = (o: Pick<Objetivo, SmartField>): number => Math.max(0, smartDone(o).indexOf(false));

/** Adds a tapped suggestion to a clause: fills it when empty, appends otherwise, never twice. */
export function addSuggestion(current: string, suggestion: string): string {
  const parts = current.split(";").map((p) => p.trim()).filter(Boolean);
  if (parts.includes(suggestion)) return current;
  return parts.length ? `${current.trim()}; ${suggestion}` : suggestion;
}

export interface IndicatorSuggestion {
  label: string;
  tipo: "Actividad" | "Resultado";
}

/** How to measure an objective of this area: the program's indicators of its variable (none for own variables). */
export function indicatorSuggestions(variable: string): IndicatorSuggestion[] {
  const v = VARS.find((x) => x.n === variable);
  if (!v) return [];
  return [
    ...v.act.map(([label]) => ({ label, tipo: "Actividad" as const })),
    ...v.res.map(([label]) => ({ label, tipo: "Resultado" as const })),
  ];
}
