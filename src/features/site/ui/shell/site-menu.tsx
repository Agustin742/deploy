"use client";

import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { HOME_WAYS } from "../../domain/home-content";
import { ACADEMY, CAREER_BRANCHES, MENU_SERVICES } from "../../domain/services";
import { RollLink } from "./roll-link";
import type { SectionLink } from "./site-page";
import styles from "./site-menu.module.css";

interface SiteMenuProps {
  sections: readonly SectionLink[];
  pricesHref: string;
  appLink: boolean;
}

const needOf = (id: string) => HOME_WAYS.find(({ service }) => service.id === id)!.title.join(" ");

/** The three services in the middle and the page's own links at the side. Without room for both, one button opens them all. */
export function SiteMenu({ sections, pricesHref, appLink }: SiteMenuProps) {
  const path = usePathname();
  const panel = useRef<HTMLDialogElement>(null);
  const currentOf = (servicePath: string) => (servicePath === path ? "page" : undefined);
  const links: SectionLink[] = [
    { href: pricesHref, label: "Precios" },
    ...(appLink ? [{ href: APP_PATH, label: "Ingresar" }] : []),
    { href: "#contacto", label: "Contacto" },
  ];

  const open = () => {
    const element = panel.current!;
    // jsdom has no showModal.
    if (element.showModal) element.showModal();
    else element.setAttribute("open", "");
  };
  const close = () => {
    const element = panel.current!;
    if (element.close) element.close();
    else element.removeAttribute("open");
  };

  return (
    <>
      <nav className={styles.services} aria-label="Servicios">
        {MENU_SERVICES.map((service) =>
          service.id === "career" ? (
            <CareerBranches key={service.id} path={path} />
          ) : (
            <RollLink key={service.id} href={service.path} label={service.shortName} current={currentOf(service.path)} />
          ),
        )}
      </nav>
      <nav className={styles.links} aria-label="Principal">
        {sections.map(({ href, label }) => (
          <RollLink key={href} href={href} label={label} section />
        ))}
        {links.map(({ href, label }) => (
          <RollLink key={href} href={href} label={label} />
        ))}
      </nav>

      <button type="button" className={styles.toggle} aria-haspopup="dialog" onClick={open}>
        Menú
      </button>
      {/* It closes before the click is handled, so the change of page or the jump is seen behind it. */}
      <dialog
        ref={panel}
        className={styles.panel}
        aria-label="Menú"
        onClickCapture={(event) => (event.target as Element).closest("a") && close()}
      >
        <button type="button" className={styles.close} onClick={close}>
          Cerrar
        </button>
        <ul className={styles.panelServices}>
          {MENU_SERVICES.map((service) => (
            <li key={service.id}>
              <Link href={service.path} aria-current={currentOf(service.path)}>
                {service.shortName} <small>{needOf(service.id)}</small>
              </Link>
              {service.id === "career" && (
                <Link href={ACADEMY.path} aria-current={currentOf(ACADEMY.path)} className={styles.panelBranch}>
                  {ACADEMY.shortName} <small>{ACADEMY.want}</small>
                </Link>
              )}
            </li>
          ))}
        </ul>
        <ul className={styles.panelLinks}>
          {[...sections, ...links].map(({ href, label }) => (
            <li key={href}>{href.startsWith("#") ? <a href={href}>{label}</a> : <Link href={href}>{label}</Link>}</li>
          ))}
        </ul>
      </dialog>
    </>
  );
}

/** Your Career opens in two under the mouse. The arrow does the same for touch screens and keyboards. */
function CareerBranches({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const arrow = useRef<HTMLButtonElement>(null);
  const [career] = CAREER_BRANCHES;

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !open) return;
    setOpen(false);
    arrow.current?.focus();
  };
  const closeOnLeaving = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };

  return (
    <div
      className={styles.branching}
      data-within={path === ACADEMY.path || undefined}
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
      onKeyDown={closeOnEscape}
      onBlur={closeOnLeaving}
    >
      <RollLink href={career.path} label={career.name} current={path === career.path ? "page" : undefined} />
      <button ref={arrow} type="button" aria-label="Opciones de Your Career" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      <ul className={styles.branches} hidden={!open}>
        {CAREER_BRANCHES.map((branch) => (
          <li key={branch.path}>
            <Link href={branch.path} aria-current={path === branch.path ? "page" : undefined} onClick={() => setOpen(false)}>
              {branch.name} <small>{branch.aim}</small>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
