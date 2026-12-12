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
 * Admin area navigation (owners and admins): tabs above the content, since Métricas has its own side filter.
 * The day-to-day follow-up comes first; the setup tabs sit apart at the right end.
 * `current` is the tab of the page, or of its parent for nested pages.
 * Owner-only tabs (Sugerencias) show only with `owner`; their pages check the role again on the server.
 */
export function AdminTabs({ current, owner = false }: { current: AdminTabPath; owner?: boolean }) {
  return (
    <nav aria-label="Administración" className="mb-2 flex flex-wrap justify-between gap-x-6 border-b border-line">
      {GROUPS.map((group) => (
        <ul key={group} aria-label={group} className="flex gap-1">
          {TABS.filter((tab) => tab.group === group && (owner || !tab.ownerOnly)).map((tab) => {
            const active = tab.href === current;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`-mb-px block border-b-2 px-3 py-2 text-small font-semibold ${
                    active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );
}
