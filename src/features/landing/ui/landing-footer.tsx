import Link from "next/link";
import { CurrentYear } from "./current-year";
import { contactLink, WHATSAPP_DISPLAY } from "@/features/offer/domain/contact";

export function FinalCta() {
  const link = contactLink();
  return (
    <section className="lp-ink py-section-sm md:py-section">
      <div className="lp-reveal mx-auto max-w-[1180px] px-4">
        <span aria-hidden="true" className="lp-label">
          Contacto
        </span>
        <h2 className="lp-display mt-4 max-w-4xl">Empezá a ordenar tu búsqueda</h2>
        <p className="lp-lead mt-8">
          Escribinos por WhatsApp y te damos acceso a tus postulaciones y tu tablero en un solo lugar.
        </p>
        <div className="lp-pill-row mt-10">
          <a {...link} className="lp-pill">
            <span>Escribir</span>{" "}
            <span>WhatsApp</span>
          </a>
          <Link href="/app" className="lp-pill">
            <span>Ya tengo cuenta</span>{" "}
            <span>Ingresar</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer id="contacto" className="py-section-sm">
      <div className="mx-auto grid max-w-[1180px] gap-8 px-4 md:grid-cols-2">
        <div>
          <b className="font-display text-section font-extrabold">Deploy your Career</b>
          <h2 className="lp-label mt-4">Contacto</h2>
          <p className="mt-1 text-muted">
            <a
              {...contactLink()}
              className="inline-flex min-h-10 items-center font-semibold text-accent underline-offset-4 hover:underline"
            >
              WhatsApp {WHATSAPP_DISPLAY}
            </a>
          </p>
        </div>
        <div className="grid gap-2 text-small text-muted">
          <p>
            Deploy your Career es un apoyo para organizar tu búsqueda laboral y no garantiza empleo ni resultados. La
            información se brinda tal como está.
          </p>
          <p>
            Tus datos personales se usan solo para brindar el servicio y no se venden a terceros. Para cualquier
            consulta, escribinos por WhatsApp.
          </p>
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-[1180px] border-t border-line px-4 pt-4 text-small text-muted">
        © <CurrentYear /> Deploy your Career. Todos los derechos reservados.
      </p>
    </footer>
  );
}
