import Link from "next/link";

export const ADMIN_PATH = "/app/admin";
export const METRICS_PATH = "/app/admin/metricas";
export const AGENDA_PATH = "/app/admin/agenda";
export const SUGGESTIONS_PATH = "/app/admin/sugerencias";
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
  { href: ADMIN_PATH, label: "Accesos" },
  { href: METRICS_PATH, label: "Métricas" },
  { href: AGENDA_PATH, label: "Agenda" },
  { href: SUGGESTIONS_PATH, label: "Sugerencias" },
] as const;

/** Admin area navigation (owners and admins). `current` is the tab of the page, or of its parent for nested pages. */
export function AdminTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Administración" className="mb-2 flex gap-1 border-b border-line">
      {TABS.map((tab) => {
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
    </nav>
  );
}
