import { GroupedNav } from "@/shared/ui/grouped-nav";

export const ADMIN_PATH = "/app/admin";
export const METRICS_PATH = "/app/admin/metricas";
export const AGENDA_PATH = "/app/admin/agenda";
export const SUGGESTIONS_PATH = "/app/admin/sugerencias";
export const TASKS_PATH = "/app/admin/tareas";
export const VARIABLES_PATH = "/app/admin/variables";
export const memberPath = (id: string) => `/app/admin/usuarios/${encodeURIComponent(id)}`;

/** `?ver=` values of the Métricas roster filter. */
export type RosterFilter = "todos" | "atencion" | "inactivos";

/** The Métricas URL for a roster filter and a mentor (`owner`, an admin's email, or everyone), leaving out the defaults. */
export function metricsHref(ver: RosterFilter, mentor = "todos"): string {
  const params = new URLSearchParams();
  if (ver !== "todos") params.set("ver", ver);
  if (mentor !== "todos") params.set("mentor", mentor);
  const query = params.toString();
  return query ? `${METRICS_PATH}?${query}` : METRICS_PATH;
}

const TABS = [
  { href: METRICS_PATH, label: "Métricas", ownerOnly: false, group: "Seguimiento" },
  { href: TASKS_PATH, label: "Tareas", ownerOnly: false, group: "Seguimiento" },
  { href: AGENDA_PATH, label: "Agenda", ownerOnly: false, group: "Seguimiento" },
  { href: ADMIN_PATH, label: "Accesos", ownerOnly: false, group: "Configuración" },
  { href: VARIABLES_PATH, label: "Variables", ownerOnly: false, group: "Configuración" },
  { href: SUGGESTIONS_PATH, label: "Sugerencias", ownerOnly: true, group: "Configuración" },
] as const;

const GROUPS = ["Seguimiento", "Configuración"] as const;

export type AdminTabPath = (typeof TABS)[number]["href"];

/**
 * Admin area navigation (owners and admins), the same collapsible groups as the member app: the day-to-day
 * follow-up and what is set up once. Beside the content on wide screens, above it on narrow ones.
 * `current` is the tab of the page, or of its parent for nested pages.
 * Owner-only tabs (Sugerencias) show only with `owner`; their pages check the role again on the server.
 */
export function AdminTabs({ current, owner = false }: { current: AdminTabPath; owner?: boolean }) {
  return (
    <GroupedNav
      label="Administración"
      activeId={current}
      className="mb-6 shrink-0 self-start lg:sticky lg:top-6 lg:mb-0 lg:w-52"
      groups={GROUPS.map((group) => ({
        id: group,
        label: group,
        items: TABS.filter((tab) => tab.group === group && (owner || !tab.ownerOnly)).map((tab) => ({
          id: tab.href,
          label: tab.label,
          href: tab.href,
        })),
      }))}
    />
  );
}
