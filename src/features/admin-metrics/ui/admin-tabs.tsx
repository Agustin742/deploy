import Link from "next/link";

export const ADMIN_PATH = "/app/admin";
export const METRICS_PATH = "/app/admin/metricas";
export const memberPath = (id: string) => `/app/admin/usuarios/${encodeURIComponent(id)}`;

const TABS = [
  { href: ADMIN_PATH, label: "Accesos" },
  { href: METRICS_PATH, label: "Métricas" },
] as const;

/** Owner area navigation. `current` is the tab of the page, or of its parent for nested pages. */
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
