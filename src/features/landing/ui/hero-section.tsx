import { Fragment, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "@/shared/ui/styles";
import { ButtonArrow } from "./button-arrow";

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
    <section className="lp-section lp-hero">
      <div className="lp-container">
        <p className="lp-label lp-hero-in">Deploy your Career / Acompañamiento + Herramienta</p>
        <h1 className="lp-display mt-6">
          <RisingWords text={HEADLINE} />
        </h1>

        <div className="mt-12 grid items-center gap-12 lg:mt-16 lg:grid-cols-2 lg:gap-20">
          <div className="lp-hero-in">
            <p className="lp-lead">
              Una persona que te acompaña sesión a sesión y una herramienta para seguir tus postulaciones, tu plan y tus tareas. Para profesionales IT de Latinoamérica.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <a href="#acceso" className={buttonClass("cta", "lg")}>
                Cómo conseguir acceso
                <ButtonArrow />
              </a>
              <Link href="/app" className={buttonClass("secondary", "lg")}>
                Ya tengo cuenta
              </Link>
            </div>
            <p className="lp-label mt-8">Acceso por invitación · Tus datos en tu cuenta</p>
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
