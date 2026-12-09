import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/features/auth/ui/sign-out-button";
import { ThemeToggle } from "@/features/theme/ui/theme-toggle";
import { BrandMark } from "@/shared/ui/brand-mark";
import { Menu, MenuItem, MenuSeparator, menuItemClass, useMenuClose } from "@/shared/ui/menu";
import { buttonClass } from "@/shared/ui/styles";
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

export interface HeaderNav {
  primary: HeaderTab[];
  /** Tabs behind the "Más" menu. */
  more: HeaderTab[];
}

export interface AppHeaderProps {
  /** Name and headline of the person; empty while the data is still loading. */
  who: string;
  initials: string;
  /** Null while the saved data is loading: the navigation depends on it. */
  nav: HeaderNav | null;
  active: TabId;
  onSelect: (tab: TabId) => void;
  /** Opens the new-application view (the global main action). */
  onNewApplication: () => void;
  /** Wide layouts get the navigation bar in the header; narrow ones use the bottom bar. */
  wide: boolean;
  /** Shows the link to the access admin page (owners and admins). */
  canAdmin?: boolean;
}

const navButton =
  "relative inline-flex min-h-10 cursor-pointer items-center gap-1 whitespace-nowrap rounded-control px-2.5 text-body transition-colors lg:px-3.5";

export function AppHeader({ who, initials, nav, active, onSelect, onNewApplication, wide, canAdmin = false }: AppHeaderProps) {
  const moreActive = nav?.more.some((t) => t.id === active) ?? false;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-3 px-4 lg:gap-6">
        <button
          type="button"
          onClick={() => onSelect("resumen")}
          className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-control"
          aria-label="Deploy your Career, ir al resumen"
        >
          <BrandMark className="size-9 shrink-0" />
          <b className="font-display text-section font-extrabold tracking-tight md:max-lg:sr-only">Deploy your Career</b>
        </button>

        {wide && nav ? (
          <nav aria-label="Secciones" className="flex min-w-0 flex-1 items-center gap-0.5">
            {nav.primary.map((t) => (
              <NavButton key={t.id} active={t.id === active} onClick={() => onSelect(t.id)}>
                {t.label}
                <TabBadge count={t.badge} />
              </NavButton>
            ))}
            {nav.more.length ? (
              <Menu
                triggerLabel="Más secciones"
                align="start"
                triggerClassName={`${navButton} ${
                  moreActive ? "bg-soft font-semibold text-ink" : "font-medium text-muted hover:bg-soft hover:text-ink"
                }`}
                trigger={
                  <>
                    Más
                    <Chevron />
                  </>
                }
              >
                {nav.more.map((t) => (
                  <MenuItem key={t.id} current={t.id === active} onSelect={() => onSelect(t.id)}>
                    {t.label}
                  </MenuItem>
                ))}
              </Menu>
            ) : null}
          </nav>
        ) : (
          <div className="flex-1" aria-hidden={wide ? true : undefined}>
            {wide && !nav ? <NavSkeleton /> : null}
          </div>
        )}

        {wide && nav ? (
          <button type="button" className={buttonClass("cta", "md")} onClick={onNewApplication}>
            <span aria-hidden="true" className="text-lg leading-none">
              +
            </span>
            <span className="max-lg:sr-only">Cargar postulación</span>
          </button>
        ) : null}

        <Menu
          // Remounting on a tab change closes the menu if it was left open.
          key={active}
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
          <CloseOnActivate>
            <ThemeToggle variant="menuitem" />
            {canAdmin ? (
              <Link href="/app/admin" role="menuitem" tabIndex={-1} className={menuItemClass}>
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

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`${navButton} ${
        active
          ? "bg-soft font-semibold text-ink after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:rounded-full after:bg-accent"
          : "font-medium text-muted hover:bg-soft hover:text-ink"
      }`}
    >
      {children}
    </button>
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

function NavSkeleton() {
  return (
    <div className="flex gap-2" aria-hidden="true">
      {[72, 104, 76, 48].map((w) => (
        <span key={w} className="h-6 animate-pulse rounded-control bg-soft motion-reduce:animate-none" style={{ width: w }} />
      ))}
    </div>
  );
}
