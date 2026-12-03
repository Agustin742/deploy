import { consultLink } from "@/features/offer/domain/contact";
import type { Product } from "@/features/offer/domain/offer";

function ConsultLink({ service }: { service: string }) {
  return (
    <a {...consultLink(service)} aria-label={`Consultar: ${service}`} className="lp-ink-link shrink-0">
      Consultar
      <span aria-hidden="true">&nbsp;→</span>
    </a>
  );
}

/** The free diagnostic as a banner row, then the paid services as giant numbered words on a dark band. */
export function ServicesList({ services }: { services: Product[] }) {
  const free = services.filter((p) => p.gratis);
  const paid = services.filter((p) => !p.gratis);

  return (
    <div className="lp-ink py-section-sm md:py-section">
      <div className="mx-auto max-w-[1180px] px-4">
        {free.map((p) => (
          <div key={p.n} className="lp-free lp-reveal">
            <div className="min-w-0">
              <b className="font-display text-section">{p.n}</b>
              <span className="ml-2 rounded-full border border-current px-2 py-px text-caption font-semibold">
                Gratis
              </span>
              <p className="mt-0.5 text-small">{p.d}</p>
            </div>
            <ConsultLink service={p.n} />
          </div>
        ))}

        <span aria-hidden="true" className="lp-label">
          Opcional
        </span>
        <h3 className="lp-title-lg mt-3">Servicios adicionales</h3>
        <ul className="mt-8 md:mt-12">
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
      </div>
    </div>
  );
}
