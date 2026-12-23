import type { Mods, Profile } from "@/features/state/domain/types";

export type TabId =
  | "resumen"
  | "plan"
  | "postulaciones"
  | "nueva"
  | "red"
  | "visibilidad"
  | "empleadores"
  | "experimentos"
  | "analisis"
  | "cv"
  | "busqueda"
  | "agenda"
  | "sugerencias"
  | "tareas"
  | "eventos"
  | "comunidad"
  | "mi-plan";

export interface TabDef {
  id: TabId;
  label: string;
}

export const DEFAULT_TAB: TabId = "resumen";

/** Tab shown when the current one is no longer available (the legacy fallback). */
export const FALLBACK_TAB: TabId = "resumen";

/**
 * Every tab of the app, in legacy order. Empleadores and Experimentos only exist while their module is on.
 * The navigation itself is grouped by `navGroups`.
 * Agenda, Sugerencias, Tareas and Eventos are member views, so owners and admins (`staff`) do not get them: they run the
 * agenda, read the suggestions, give the tasks and answer the events from the admin panel.
 */
export function visibleTabs(mods: Mods, staff = false): TabDef[] {
  const tabs: TabDef[] = [
    { id: "resumen", label: "Resumen" },
    { id: "plan", label: "Plan" },
    { id: "postulaciones", label: "Postulaciones" },
    { id: "nueva", label: "Cargar postulación" },
    { id: "red", label: "Red" },
    { id: "visibilidad", label: "Visibilidad" },
  ];
  if (mods.empleadores) tabs.push({ id: "empleadores", label: "Empleadores" });
  if (mods.experimentos) tabs.push({ id: "experimentos", label: "Experimentos" });
  tabs.push(
    { id: "analisis", label: "Análisis" },
    { id: "cv", label: "Mi CV" },
    { id: "busqueda", label: "Búsqueda diaria" },
  );
  if (!staff) {
    tabs.push(
      { id: "agenda", label: "Agenda" },
      { id: "sugerencias", label: "Sugerencias" },
      { id: "tareas", label: "Tareas" },
      { id: "eventos", label: "Eventos" },
    );
  }
  tabs.push({ id: "comunidad", label: "Comunidad" }, { id: "mi-plan", label: "Mi plan" });
  return tabs;
}

export type NavGroupId = "inicio" | "busqueda" | "desarrollo" | "eventos" | "comunidad" | "acompanante";

export interface NavGroup {
  id: NavGroupId;
  label: string;
  /** Shorter name for the mobile bottom bar. */
  short: string;
  tabs: TabDef[];
}

/**
 * The navigation, grouped by what each section is for: searching, growing, and working with the companion.
 * Cargar postulación is the global action, and Sugerencias and Mi plan live in the account menu, so none is listed.
 */
const GROUPS: readonly { id: NavGroupId; label: string; short: string; tabs: readonly TabId[] }[] = [
  { id: "inicio", label: "Inicio", short: "Inicio", tabs: ["resumen"] },
  { id: "busqueda", label: "Mi búsqueda", short: "Búsqueda", tabs: ["postulaciones", "analisis", "busqueda", "empleadores", "experimentos"] },
  { id: "desarrollo", label: "Mi desarrollo", short: "Desarrollo", tabs: ["plan", "cv", "red", "visibilidad"] },
  // On its own, always in sight: inside a closed group nobody found it.
  { id: "eventos", label: "Eventos", short: "Eventos", tabs: ["eventos"] },
  { id: "comunidad", label: "Comunidad", short: "Comunidad", tabs: ["comunidad"] },
  { id: "acompanante", label: "Mi acompañante", short: "Mentoría", tabs: ["tareas", "agenda"] },
];

/** The groups with the sections this person can see; a group left empty (staff have no companion and see the events in the admin panel) is dropped. */
export function navGroups(mods: Mods, staff = false): NavGroup[] {
  const all = visibleTabs(mods, staff);
  return GROUPS.map((g) => ({ ...g, tabs: g.tabs.flatMap((id) => all.find((t) => t.id === id) ?? []) })).filter(
    (g) => g.tabs.length > 0,
  );
}

/** The bottom bar has no room for a sixth slot: Eventos goes inside Comunidad, which then opens a menu with both. */
export function mobileGroups<T extends TabDef, G extends { id: NavGroupId; tabs: T[] }>(groups: (G & { tabs: T[] })[]): (G & { tabs: T[] })[] {
  const events = groups.find((g) => g.id === "eventos");
  if (!events) return groups;
  return groups
    .filter((g) => g !== events)
    .map((g) => (g.id === "comunidad" ? { ...g, tabs: [...g.tabs.map((t) => ({ ...t, label: "Personas" })), ...events.tabs] } : g));
}

const ALL_MODS_ON: Mods = {
  valores: true,
  marca: true,
  empleadores: true,
  seguimiento: true,
  informativas: true,
  experimentos: true,
  visibilidad: true,
  ia: true,
};

export const isTabId = (value: string): value is TabId =>
  visibleTabs(ALL_MODS_ON).some((t) => t.id === value);

export const resolveTab = (tab: TabId, mods: Mods, staff = false): TabId =>
  visibleTabs(mods, staff).some((t) => t.id === tab) ? tab : FALLBACK_TAB;

/** Subtitle of the brand: the person's name (or a hint to load the CV) and headline. */
export const whoLine = (profile: Pick<Profile, "name" | "headline">): string =>
  [profile.name || "Cargá tu CV para ver tu nombre", profile.headline].filter(Boolean).join(" · ");

/** Up to two initials of a person's name; without a name, the email's first letter; else an empty string. */
export const initialsOf = (name: string, email = ""): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || email.trim().charAt(0).toUpperCase();
