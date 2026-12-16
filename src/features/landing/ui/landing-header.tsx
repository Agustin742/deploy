import Link from "next/link";
import { EVENTS_PATH } from "@/features/events/domain/paths";
import { contactLink } from "@/features/offer/domain/contact";
import { ThemeToggle } from "@/features/theme/ui/theme-toggle";
import { BrandMark } from "@/shared/ui/brand-mark";
import { buttonClass } from "@/shared/ui/styles";

const ANCHORS = [
  ["Acompañamiento", "#acompanamiento"],
  ["Producto", "#producto"],
  ["Precios", "#acceso"],
  ["Preguntas", "#preguntas"],
] as const;

export function LandingHeader() {
  return (
    <header className="lp-header sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="lp-container flex h-16 items-center gap-2 md:gap-6">
        <a href="#" className="flex shrink-0 items-center gap-2.5 rounded-control" aria-label="Deploy your Career, inicio">
          <BrandMark className="size-9 shrink-0" />
          <b className="font-display text-section font-extrabold tracking-tight max-sm:sr-only">Deploy your Career</b>
        </a>

        <nav aria-label="Secciones" className="hidden flex-1 items-center gap-1 md:flex">
          {ANCHORS.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="inline-flex min-h-10 items-center rounded-control px-3 font-medium text-muted hover:bg-soft hover:text-ink"
            >
              {label}
            </a>
          ))}
          <Link
            href={EVENTS_PATH}
            className="inline-flex min-h-10 items-center rounded-control px-3 font-medium text-muted hover:bg-soft hover:text-ink"
          >
            Eventos
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/app" className={buttonClass("ghost", "md")}>
            Ingresar
          </Link>
          <a {...contactLink()} className={buttonClass("cta", "md")}>
            Pedir acceso
          </a>
          <ThemeToggle variant="icon" />
        </div>
      </div>
    </header>
  );
}
