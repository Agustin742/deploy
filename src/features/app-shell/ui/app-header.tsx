import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/features/auth/ui/sign-out-button";
import { ThemeToggle } from "@/features/theme/ui/theme-toggle";
import { BrandMark } from "@/shared/ui/brand-mark";
import { Menu, MenuItem, MenuSeparator, menuItemClass, useMenuClose } from "@/shared/ui/menu";
import { buttonClass } from "@/shared/ui/styles";
import { METRICS_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import type { TabId } from "../domain/tabs";

export interface HeaderTab {
  id: TabId;
  label: string;
  /** Things waiting in that tab (the reminders on Resumen); shown as a small count. */
  badge?: number;
}

/** Small count next to a tab label; screen readers hear "(N pendientes)" as part of the name. */
export function TabBadge({ count, part = "both" }: { count?: number; part?: "both" | "dot" | "label" }) {
  if (!count) return null;
  const label = <span className="sr-only">{` (${count} ${count === 1 ? "pendiente" : "pendientes"})`}</span>;
  if (part === "label") return label;
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-grid min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.6875rem] font-bold leading-[1.125rem] text-bg"
      >
        {count}
      </span>
      {part === "both" ? label : null}
    </>
  );
}

export interface AppHeaderProps {
  /** Name and headline of the person; empty while the data is still loading. */
  who: string;
  initials: string;
  /** False while the saved data is loading. */
  ready: boolean;
  onHome: () => void;
  /** Opens the new-application view (the global main action). */
  onNewApplication: () => void;
  /** Opens Sugerencias from the account menu; members only. */
  onSuggestions?: () => void;
  /** Wide layouts get the main action in the header; narrow ones have it in the bottom bar. */
  wide: boolean;
  /** Remounts the account menu on a section change, which closes it if it was left open. */
  menuKey: string;
  /** Shows the link to the admin panel (owners and admins). */
  canAdmin?: boolean;
}

export function AppHeader({ who, initials, ready, onHome, onNewApplication, onSuggestions, wide, menuKey, canAdmin = false }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1380px] items-center gap-3 px-4 lg:gap-6">
        <button
          type="button"
          onClick={onHome}
          className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-control"
          aria-label="Deploy your Career, ir al resumen"
        >
          <BrandMark className="size-9 shrink-0" />
          <b className="font-display text-section font-extrabold tracking-tight">Deploy your Career</b>
        </button>

        <div className="flex-1" />

        {wide && ready ? (
          <button type="button" className={buttonClass("cta", "md")} onClick={onNewApplication}>
            <span aria-hidden="true" className="text-lg leading-none">
              +
            </span>
            Cargar postulación
          </button>
        ) : null}

        <Menu
          key={menuKey}
          triggerLabel="Cuenta"
          triggerClassName="flex min-h-10 cursor-pointer items-center gap-2 rounded-control border border-line-strong bg-surface py-1 pl-1 pr-2.5 hover:bg-soft"
          trigger={
            <>
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-full bg-soft font-display text-small font-bold"
              >
                {initials || "•"}
              </span>
              <Chevron />
            </>
          }
          panelClassName="w-72"
        >
          <div className="px-3 pb-1 pt-2" role="presentation">
            <div className="app-label">Cuenta</div>
            <div className="mt-0.5 break-words text-body font-semibold">{who || "Cargando…"}</div>
          </div>
          <MenuSeparator />
          {onSuggestions ? <MenuItem onSelect={onSuggestions}>Sugerencias</MenuItem> : null}
          <CloseOnActivate>
            <ThemeToggle variant="menuitem" />
            {canAdmin ? (
              <Link href={METRICS_PATH} role="menuitem" tabIndex={-1} className={menuItemClass}>
                Panel de administración
              </Link>
            ) : null}
            <MenuSeparator />
            <SignOutButton variant="menuitem" />
          </CloseOnActivate>
        </Menu>
      </div>
    </header>
  );
}

/** Closes the surrounding menu when any item inside is activated (items that are not `MenuItem` do not do it). */
function CloseOnActivate({ children }: { children: ReactNode }) {
  const close = useMenuClose();
  return (
    // `contents` keeps the wrapper out of the layout; the click bubbles up from the real button or link.
    <div role="presentation" className="contents" onClick={close}>
      {children}
    </div>
  );
}

export function Chevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 8 5 5 5-5" />
    </svg>
  );
}
