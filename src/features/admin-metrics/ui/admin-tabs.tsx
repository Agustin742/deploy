import Link from "next/link";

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
 * Admin area navigation (owners and admins), in two groups: the day-to-day follow-up first, then what is set up once.
 * `current` is the tab of the page, or of its parent for nested pages.
 * Owner-only tabs (Sugerencias) show only with `owner`; their pages check the role again on the server.
 */
export function AdminTabs({ current, owner = false }: { current: AdminTabPath; owner?: boolean }) {
  return (
    <nav aria-label="Administración" className="mb-2 flex flex-wrap items-end gap-x-6 border-b border-line">
      {GROUPS.map((group) => (
        <div key={group} role="group" aria-labelledby={`admin-group-${group}`} className="flex flex-col">
          <span id={`admin-group-${group}`} className="app-label px-3">
            {group}
          </span>
          <div className="flex gap-1">
            {TABS.filter((tab) => tab.group === group && (owner || !tab.ownerOnly)).map((tab) => {
              const active = tab.href === current;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`-mb-px border-b-2 px-3 py-2 text-small font-semibold ${
                    active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
