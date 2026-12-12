import { OFERTA } from "@/features/offer/domain/offer";
import { PROMO_DISCOUNT, SESSION_PRICES } from "@/features/offer/domain/prices";
import { PlanCard } from "./plan-card";
import { SectionHead } from "./section-head";
import { ServicesList } from "./services-list";

const STEPS = ["Nos escribís por WhatsApp", "Habilitamos tu email", "Entrás con Google o con un link por email"] as const;

/** The limited-time promotion: a full border and a tint, never a fake countdown. */
function PromoNote() {
  return (
    <div className="lp-promo lp-reveal">
      <span aria-hidden="true" className="lp-promo-dot" />
      <div>
        <b className="lp-label text-ink">Promoción por tiempo limitado</b>
        <p className="mt-1">
          {PROMO_DISCOUNT}% de descuento en cada sesión. Termina pronto: aprovechá el precio ahora.
        </p>
      </div>
    </div>
  );
}

function PriceTable() {
  return (
    <table className="lp-prices lp-reveal">
      <caption className="sr-only">Precio por sesión en cada país, con {PROMO_DISCOUNT}% de descuento</caption>
      <thead>
        <tr>
          <th scope="col">País</th>
          <th scope="col">Precio base</th>
          <th scope="col">
            <span className="lp-promo-tag">−{PROMO_DISCOUNT}%</span>
            <span className="sr-only">Con descuento</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {SESSION_PRICES.map((p) => (
          <tr key={p.country}>
            <th scope="row">{p.country}</th>
            <td>
              <s>{p.base}</s>
            </td>
            <td>{p.promo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Prices: the session price per country with the promotion, the tool included with the coaching, then services. */
export function PricingSection() {
  const [tool, ...services] = OFERTA.productos;

  return (
    <section id="acceso">
      <div className="lp-section lp-band-soft">
        <div className="lp-container grid items-start gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-20">
          <div className="min-w-0">
            <SectionHead label="Precios" title="Precio por sesión">
              Cada sesión es con tu mentor/a. La herramienta viene incluida con el acompañamiento.
            </SectionHead>
            <div className="mt-10">
              <PromoNote />
            </div>
            <div className="mt-8">
              <PriceTable />
            </div>
          </div>
          <div className="min-w-0 lg:sticky lg:top-28">
            <div className="lp-reveal">
              <PlanCard product={tool} />
            </div>
            <ol className="lp-reveal mt-10 grid gap-5">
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
        </div>
      </div>

      <ServicesList services={services} />
    </section>
  );
}
