import { OFERTA } from "@/features/offer/domain/offer";
import { PlanCard } from "./plan-card";
import { SectionHead } from "./section-head";
import { ServicesList } from "./services-list";

const STEPS = ["Nos escribís por WhatsApp", "Habilitamos tu email", "Entrás con Google o con un link por email"] as const;

/** Access: the dominant tool plan on the soft band, then the optional services back on the page background. */
export function PricingSection() {
  const [tool, ...services] = OFERTA.productos;

  return (
    <section id="acceso">
      <div className="lp-section lp-band-soft">
        <div className="lp-container grid items-start gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-20">
          <div>
            <SectionHead label="Acceso" title="Conseguí tu acceso">
              Escribinos por WhatsApp y te damos acceso a la herramienta. Los servicios se consultan aparte.
            </SectionHead>
            <ol className="lp-reveal mt-12 grid gap-5">
              {STEPS.map((step, i) => (
                <li key={step} className="lp-step">
                  <span aria-hidden="true" className="lp-label">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="lp-reveal">
            <PlanCard product={tool} />
          </div>
        </div>
      </div>

      <ServicesList services={services} />
    </section>
  );
}
