import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { HOME_PATH } from "../../domain/services";
import { RollLink } from "./roll-link";
import styles from "./site.module.css";

export interface SectionLink {
  href: string;
  label: string;
}

interface SitePageProps {
  /** Links of the menu before the fixed ones. They leave the menu on phones. */
  sections: readonly SectionLink[];
  /** Skin and movement of the page. */
  motion: ReactNode;
  /** Last invitation, over the skin. */
  closing: ReactNode;
  /** Extra line beside the legal links. */
  legalNote?: ReactNode;
  /** Gradient that keeps the menu readable over the skin; "solid" is for pages without a scene that colours the menu. */
  headerShade?: "none" | "soft" | "strong" | "solid";
  /** Where "Precios" leads: the prices of the page, or the contact when the page has none. */
  pricesHref?: string;
  /** The way into the tool. Only Deploy Your Career shows it: the tool is part of that service alone. */
  appLink?: boolean;
  children: ReactNode;
}

/** Frame every page of the site shares: menu, live skin behind, content and closing. */
export function SitePage({ sections, motion, closing, legalNote, headerShade = "soft", pricesHref = "#contacto", appLink = false, children }: SitePageProps) {
  return (
    <div className={styles.site} data-site>
      {motion}
      <header className={styles.header} data-part="header" data-shade={headerShade} data-bare={headerShade === "none" || undefined}>
        <Link href={HOME_PATH} className={styles.brand}>
          <Image src="/site/mark.webp" width={34} height={34} alt="" />
          Somos Deploy
        </Link>
        <nav className={styles.nav} aria-label="Principal">
          {sections.map(({ href, label }) => (
            <RollLink key={href} href={href} label={label} section />
          ))}
          <RollLink href={pricesHref} label="Precios" />
          {appLink && <RollLink href={APP_PATH} label="Ingresar" />}
          <RollLink href="#contacto" label="Contacto" />
        </nav>
      </header>
      <main>{children}</main>
      <footer id="contacto" className={styles.footer} data-part="footer">
        <div className={styles.closing} data-part="footer-content">
          <div className={styles.ask}>{closing}</div>
          <div className={styles.legal}>
            {legalNote}
            <span>Somos Deploy</span>
            <Link href="/eventos">Eventos</Link>
            <Link href={PRIVACY_PATH}>Privacidad</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
