import { contactLink } from "@/features/offer/domain/contact";
import type { Product } from "@/features/offer/domain/offer";
import { buttonClass } from "@/shared/ui/styles";
import { ButtonArrow } from "./button-arrow";

/** The tool, included with the coaching for 1 year. Access is requested over WhatsApp. */
export function PlanCard({ product }: { product: Product }) {
  const link = contactLink();

  return (
    <article className="lp-plan">
      <span className="lp-label">Incluida con el acompañamiento · 1 año</span>
      <h3 className="mt-4 font-display text-[clamp(1.75rem,1rem+2vw,2.5rem)] font-extrabold leading-tight tracking-[-0.03em]">
        {product.n}
      </h3>
      <p className="mt-2 text-muted">{product.d}</p>

      <ul className="mt-8 grid gap-3.5 border-t border-line pt-8">
        {product.inc.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-lime text-lime-ink">
              <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="m4.5 10.5 3.5 3.5 7.5-8" />
              </svg>
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <a {...link} className={`${buttonClass("cta", "lg")} mt-10 w-full`}>
        Pedir acceso por WhatsApp
        <ButtonArrow />
      </a>
    </article>
  );
}
