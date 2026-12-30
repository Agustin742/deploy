import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { ALL_PRICES_HREF, HOME_PATH } from "../../domain/services";
import { SiteMenu } from "./site-menu";
import styles from "./site.module.css";

export interface SectionLink {
  href: string;
  label: string;
}

interface SitePageProps {
  /** Links of the menu before the fixed ones. */
  sections: readonly SectionLink[];
  /** Skin and movement of the page. */
  motion: ReactNode;
  /** Last invitation, over the skin. */
  closing: ReactNode;
  /** Extra line beside the legal links. */
  legalNote?: ReactNode;
  /** Gradient that keeps the menu readable over the skin. */
  headerShade?: "none" | "soft" | "strong";
  /** Where "Precios" leads: the prices of the page, or those of every service when the page has none. */
  pricesHref?: string;
  /** The way into the tool, in the menu and floating over the page. Only Deploy Your Career shows it: the tool is part of that service alone. */
  appLink?: boolean;
  children: ReactNode;
}

/** Frame every page of the site shares: menu, live skin behind, content and closing. */
export function SitePage({ sections, motion, closing, legalNote, headerShade = "soft", pricesHref = ALL_PRICES_HREF, appLink = false, children }: SitePageProps) {
  return (
    <div className={styles.site} data-site>
      {motion}
      <header className={styles.header} data-part="header" data-shade={headerShade} data-bare={headerShade === "none" || undefined}>
        <Link href={HOME_PATH} className={styles.brand} data-part="brand">
          <Image src="/site/mark.webp" width={34} height={34} alt="" />
          <span>Somos Deploy</span>
        </Link>
        <SiteMenu sections={sections} pricesHref={pricesHref} appLink={appLink} />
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
      {appLink ? (
        <Link href={APP_PATH} className={styles.enter}>
          Ingresar a la plataforma
        </Link>
      ) : null}
    </div>
  );
}
