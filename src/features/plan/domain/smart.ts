import type { Objetivo } from "@/features/state/domain/types";
import type { CoachArea } from "./coach-variables";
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

const written = (value: string | undefined) => String(value || "").trim() !== "";

/**
 * Which letters are lit. The deadline fills itself in, so T lights only once there is an objective to
 * have a deadline for: a new objective starts with every letter dark.
 */
export const smartDone = (o: Pick<Objetivo, SmartField>): boolean[] =>
  SMART_STEPS.map((s) => written(o[s.field]) && (s.field !== "plazo" || written(o.objetivo)));

/** The step to open: the first clause still empty, or S when the objective is complete. */
export const firstOpenStep = (o: Pick<Objetivo, SmartField>): number => Math.max(0, smartDone(o).indexOf(false));

/** Adds a tapped suggestion to a clause: fills it when empty, appends otherwise, never twice. */
export function addSuggestion(current: string, suggestion: string): string {
  const parts = current.split(";").map((p) => p.trim()).filter(Boolean);
  if (parts.includes(suggestion)) return current;
  return parts.length ? `${current.trim()}; ${suggestion}` : suggestion;
}

/** Example objectives by area id, so the hint under S fits the area chosen. */
const EXAMPLES: Record<string, string> = {
  networking: "Escribirle a 3 personas que trabajan en empresas que me interesan",
  empresas: "Investigar 3 empresas del rubro y anotar qué perfiles buscan",
  puestos: "Leer 5 avisos del puesto que busco y anotar los requisitos que se repiten",
  plataformas: "Probar 2 plataformas de empleo nuevas y quedarme con la que más sirva",
  postulaciones: "Postularme a 5 ofertas que encajen con mi perfil",
  comunidades: "Publicar o comentar en LinkedIn 3 veces esta semana",
  tiempo: "Reservar 1 hora por día, de lunes a viernes, para la búsqueda",
  mejora: "Revisar el viernes qué funcionó en la semana y elegir un ajuste",
  entrevistas: "Preparar mis respuestas a 3 preguntas típicas de entrevista",
  actualizacion: "Terminar 2 módulos del curso que estoy haciendo",
};
const GENERAL_EXAMPLE = "Algo concreto que dependa de vos, con una cantidad";

/**
 * An example objective for the area: the program's own areas have one, a companion's variable has the one
 * they wrote; anything else gets a general hint.
 */
export function exampleFor(variable: string, coach: CoachArea[] = []): string {
  const id = VARS.find((v) => v.n === variable)?.id;
  if (id && EXAMPLES[id]) return EXAMPLES[id];
  return coach.find((c) => c.name === variable)?.example || GENERAL_EXAMPLE;
}
