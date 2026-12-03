import type { ReactNode } from "react";
import { ApplicationFormMock, DashboardMock } from "./product-mockups";

const VALUES = [
  ["Carga rápida", "Pegá la oferta y guardá la postulación en pocos pasos. La fuente se detecta sola."],
  ["Tablero claro", "Mirá tus estados, las respuestas y las postulaciones por mes en un solo vistazo."],
  ["Cuenta propia", "Tus datos se guardan en tu cuenta, no en un archivo suelto."],
] as const;

export function ValueStrip() {
  return (
    <section className="border-b border-line py-section-sm md:py-section">
      <ul className="lp-reveal mx-auto grid max-w-[1180px] gap-10 px-4 md:grid-cols-3 md:gap-8">
        {VALUES.map(([title, text], i) => (
          <li key={title} className="border-t border-line-strong pt-4">
            <span aria-hidden="true" className="lp-label">
              {String(i + 1).padStart(2, "0")}.
            </span>
            <h2 className="lp-title-lg mt-3">{title}</h2>
            <p className="lp-lead mt-4">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProductRow({
  title,
  index,
  children,
  visual,
  flip = false,
}: {
  title: string;
  index: string;
  children: ReactNode;
  visual: ReactNode;
  flip?: boolean;
}) {
  return (
    <div className="lp-reveal grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={`min-w-0 ${flip ? "lg:order-2" : ""}`}>
        <span className="lp-label">
          {index}
        </span>
        <h3 className="lp-title-lg mt-3">{title}</h3>
        <p className="lp-lead mt-5">{children}</p>
      </div>
      {visual}
    </div>
  );
}

export function ProductSection() {
  return (
    <section id="producto" className="py-section-sm md:py-section">
      <div className="mx-auto grid max-w-[1180px] gap-20 px-4 md:gap-32">
        <ProductRow index="Cargar" title="Cargá cada postulación sin vueltas" visual={<ApplicationFormMock />}>
          Pegá el link y el texto de la oferta. El match con tu CV se calcula mientras pegás y la postulación queda
          guardada con su estado.
        </ProductRow>
        <ProductRow index="Resumen" title="Mirá cómo avanza tu búsqueda" visual={<DashboardMock />} flip>
          El Resumen te muestra cuántas postulaciones enviaste este mes, cuántas siguen en curso y tu tasa de
          respuesta, con la evolución mes a mes.
        </ProductRow>
      </div>
    </section>
  );
}
