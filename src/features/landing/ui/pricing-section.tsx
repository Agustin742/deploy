import { OFERTA } from "@/features/offer/domain/offer";
import { PlanCard } from "./plan-card";
import { ServicesList } from "./services-list";

const STEPS = ["Nos escribís por WhatsApp", "Habilitamos tu email", "Entrás con Google o con un link por email"] as const;

/** Access section: the dominant tool plan and how access works, then the optional services on a dark band. */
export function PricingSection() {
  const [tool, ...services] = OFERTA.productos;

  return (
    <section id="acceso">
      <div className="bg-soft py-section-sm md:py-section">
        <div className="mx-auto max-w-[1180px] px-4">
          <div className="lp-reveal mx-auto max-w-3xl text-center">
            <span aria-hidden="true" className="lp-label">
              Acceso
            </span>
            <h2 className="lp-title-xl mt-3">Conseguí tu acceso</h2>
            <p className="lp-lead mx-auto mt-5">
              Escribinos por WhatsApp y te damos acceso a la herramienta. Los servicios se consultan aparte.
            </p>
          </div>

          <div className="lp-reveal mt-12">
            <PlanCard product={tool} />
          </div>

          <ol className="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-small text-muted">
            {STEPS.map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="font-medium text-ink">{step}</span>
                {i < STEPS.length - 1 ? <span aria-hidden="true">→</span> : null}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ServicesList services={services} />
    </section>
  );
}
