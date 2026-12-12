import Link from "next/link";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { CurrentYear } from "./current-year";
import { contactLink, WHATSAPP_DISPLAY } from "@/features/offer/domain/contact";
import { buttonClass } from "@/shared/ui/styles";
import { ButtonArrow } from "./button-arrow";

/** The conversion moment gets the one bold color band of the page. */
export function FinalCta() {
  const link = contactLink();
  return (
    <section className="lp-section lp-band-lime">
      <div className="lp-container lp-reveal">
        <span aria-hidden="true" className="lp-label">
          Contacto
        </span>
        <h2 className="lp-display mt-6 max-w-4xl">Empezá a ordenar tu búsqueda</h2>
        <p className="lp-lead mt-8">
          Escribinos por WhatsApp: coordinamos tu primera sesión con tu mentor/a y te damos acceso a la herramienta.
        </p>
        <div className="mt-12 flex flex-wrap items-center gap-3">
          <a {...link} className={buttonClass("cta", "lg")}>
            Pedir acceso por WhatsApp
            <ButtonArrow />
          </a>
          <Link href="/app" className={buttonClass("secondary", "lg")}>
            Ya tengo cuenta
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer id="contacto" className="py-16">
      <div className="lp-container grid gap-8 md:grid-cols-2">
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
          <p>
            <Link href={PRIVACY_PATH} className="font-semibold text-ink underline underline-offset-4 hover:text-accent">
              Política de privacidad
            </Link>
          </p>
        </div>
      </div>
      <p className="lp-container mt-10 border-t border-line pt-5 text-small text-muted">
        © <CurrentYear /> Deploy your Career. Todos los derechos reservados.
      </p>
    </footer>
  );
}
