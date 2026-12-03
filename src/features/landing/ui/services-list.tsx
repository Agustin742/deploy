import { consultLink } from "@/features/offer/domain/contact";
import type { Product } from "@/features/offer/domain/offer";
import { buttonClass } from "@/shared/ui/styles";
import { ButtonArrow } from "./button-arrow";
import { SectionHead } from "./section-head";

function ConsultLink({ service }: { service: string }) {
  return (
    <a {...consultLink(service)} aria-label={`Consultar: ${service}`} className={`${buttonClass("secondary", "md")} shrink-0`}>
      Consultar
      <ButtonArrow />
    </a>
  );
}

/** Optional services as giant numbered words that light up near the viewport center, then the free diagnostic. */
export function ServicesList({ services }: { services: Product[] }) {
  const free = services.filter((p) => p.gratis);
  const paid = services.filter((p) => !p.gratis);

  return (
    <div className="lp-section">
      <div className="lp-container">
        <SectionHead label="Opcional" title="Servicios adicionales" as="h3" />
        <ul className="mt-12 md:mt-16">
          {paid.map((p, i) => (
            <li key={p.n} className="lp-svc">
              <span aria-hidden="true" className="lp-svc-num">
                {String(i + 1).padStart(2, "0")}.
              </span>
              <b className="lp-svc-name">{p.n}</b>
              <div className="lp-svc-more">
                <p>{p.d}</p>
                <ConsultLink service={p.n} />
              </div>
            </li>
          ))}
        </ul>

        {free.map((p) => (
          <div key={p.n} className="lp-free lp-reveal">
            <div className="min-w-0">
              <span className="lp-label">Gratis</span>
              <b className="mt-2 block font-display text-[1.375rem] font-bold tracking-[-0.02em]">{p.n}</b>
              <p className="mt-1 text-muted">{p.d}</p>
            </div>
            <ConsultLink service={p.n} />
          </div>
        ))}
      </div>
    </div>
  );
}
