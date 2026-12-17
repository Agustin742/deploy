import type { ReactNode } from "react";
import { Menu, MenuItem } from "@/shared/ui/menu";
import { mobileGroups, type NavGroupId, type TabId } from "../domain/tabs";
import { TabBadge } from "./app-header";
import type { NavGroupView } from "./side-nav";

export interface MobileNavProps {
  groups: NavGroupView[];
  active: TabId;
  onSelect: (tab: TabId) => void;
  onNewApplication: () => void;
}

const cell =
  "flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 px-0.5 text-caption transition-colors max-[359px]:px-0 max-[359px]:text-[0.625rem]";

const ICONS: Record<NavGroupId, ReactNode> = {
  inicio: <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10" />,
  busqueda: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  desarrollo: <path d="m3 17 6-6 4 4 8-8M14 7h7v7" />,
  eventos: <path d="M5 6h14v14H5zM5 11h14M9 3v5M15 3v5" />,
  comunidad: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M18 20a6 6 0 0 0-3-5.2" />,
  acompanante: <path d="M4 5h16v11H9l-5 4Z" />,
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/**
 * Fixed bottom bar for narrow screens: one slot per group and the central "load application" action.
 * A group with one section opens it; a group with more opens a menu with its sections,
 * centered on the screen so it never runs past an edge.
 */
export function MobileNav({ groups, active, onSelect, onNewApplication }: MobileNavProps) {
  const tone = (on: boolean) => (on ? "font-semibold text-accent" : "font-medium text-muted");
  const [first, second, third, fourth, fifth] = mobileGroups(groups);

  const face = (g: NavGroupView, badge: number) => (
    <>
      <span className="relative">
        <Icon>{ICONS[g.id]}</Icon>
        {badge ? (
          <span className="absolute -right-2.5 -top-1.5">
            <TabBadge count={badge} part="dot" />
          </span>
        ) : null}
      </span>
      {g.short}
      <TabBadge count={badge} part="label" />
    </>
  );

  const slot = (g: NavGroupView | undefined) => {
    if (!g) return <li />;
    const on = g.tabs.some((t) => t.id === active);
    const badge = g.tabs.reduce((sum, t) => sum + (t.badge ?? 0), 0);
    if (g.tabs.length === 1) {
      const only = g.tabs[0];
      return (
        <li key={g.id}>
          <button
            type="button"
            aria-current={on ? "page" : undefined}
            onClick={() => onSelect(only.id)}
            className={`${cell} ${tone(on)}`}
          >
            {face(g, badge)}
          </button>
        </li>
      );
    }
    return (
      <li key={g.id}>
        <Menu triggerLabel={g.label} side="top" align="container" triggerClassName={`${cell} ${tone(on)}`} panelClassName="w-64" trigger={face(g, badge)}>
          {g.tabs.map((t) => (
            <MenuItem key={t.id} current={t.id === active} onSelect={() => onSelect(t.id)}>
              {t.label}
              {t.badge ? ` (${t.badge})` : ""}
            </MenuItem>
          ))}
        </Menu>
      </li>
    );
  };

  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-surface pb-[env(safe-area-inset-bottom)] shadow-raised"
    >
      <ul className={`mx-auto grid max-w-md items-end ${fifth ? "grid-cols-[repeat(6,auto)]" : "grid-cols-5"}`}>
        {slot(first)}
        {slot(second)}
        <li className="flex justify-center">
          <button
            type="button"
            onClick={onNewApplication}
            aria-label="Cargar postulación"
            className="btn btn-cta -mt-5 mb-1.5 size-14 rounded-full p-0 text-[1.75rem] leading-none"
          >
            +
          </button>
        </li>
        {slot(third)}
        {slot(fourth)}
        {fifth ? slot(fifth) : null}
      </ul>
    </nav>
  );
}
