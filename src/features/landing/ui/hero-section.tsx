import { Fragment, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "@/shared/ui/styles";

const HEADLINE = "Cargá tus postulaciones rápido y mirá cómo avanza tu búsqueda";

/** Splits the headline into words that rise one by one; the spaces stay real text for screen readers. */
function RisingWords({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <Fragment key={`${word}-${i}`}>
      {i > 0 ? " " : null}
      <span className="lp-word">
        <span style={{ "--i": i } as CSSProperties}>{word}</span>
      </span>
    </Fragment>
  ));
}

export function HeroSection() {
  return (
    <section className="py-section-sm md:py-section">
      <div className="mx-auto max-w-[1180px] px-4">
        <p className="lp-label lp-hero-in mb-6">Deploy your Career / Herramienta</p>
        <h1 className="lp-display">
          <RisingWords text={HEADLINE} />
        </h1>

        <div className="mt-10 grid items-center gap-12 lg:mt-14 lg:grid-cols-2 lg:gap-16">
          <div className="lp-hero-in">
            <p className="lp-lead">
              Seguimiento de postulaciones, plan semanal y tablero para profesionales IT de Latinoamérica.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="#acceso" className={`${buttonClass("cta", "lg")} btn-lift`}>
                Cómo conseguir acceso
              </a>
              <Link
                href="/app"
                className="inline-flex min-h-10 items-center font-semibold text-accent underline-offset-4 hover:underline"
              >
                Ya tengo cuenta → Ingresar
              </Link>
            </div>
            <p className="mt-5 text-small text-muted">Acceso por invitación · Tus datos en tu cuenta</p>
            <a href="#producto" className="lp-label mt-10 inline-flex min-h-10 items-center hover:text-ink">
              <span aria-hidden="true">↓&nbsp;</span>Ver el producto
            </a>
          </div>

          <div className="lp-hero-in min-w-0">
            <HeroImage />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Transparent artwork: it sits directly on the page background in light and dark themes. */
function HeroImage() {
  return (
    <div className="hero-float mx-auto w-full max-w-[480px] lg:mx-0 lg:ml-auto lg:max-w-none lg:w-[104%] lg:-mr-[4%]">
      <Image
        src="/hero-banner.webp"
        width={1398}
        height={856}
        priority
        sizes="(min-width: 1024px) 50vw, 100vw"
        alt="Sapito de Deploy your Career ayudando a una persona a postularse desde su notebook"
        className="h-auto w-full"
      />
    </div>
  );
}
