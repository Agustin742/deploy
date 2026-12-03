import type { ReactNode } from "react";
import { ApplicationFormMock, DashboardMock } from "./product-mockups";

function ProductRow({
  title,
  label,
  children,
  visual,
  flip = false,
}: {
  title: string;
  label: string;
  children: ReactNode;
  visual: ReactNode;
  flip?: boolean;
}) {
  return (
    <div className="lp-reveal grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
      <div className={`min-w-0 ${flip ? "lg:order-2" : ""}`}>
        <span aria-hidden="true" className="lp-label">
          {label}
        </span>
        <h3 className="lp-title-xl mt-4">{title}</h3>
        <p className="lp-lead mt-6">{children}</p>
      </div>
      {visual}
    </div>
  );
}

export function ProductSection() {
  return (
    <section id="producto" className="lp-section">
      <div className="lp-container grid gap-24 md:gap-40">
        <ProductRow label="Cargar" title="Cargá cada postulación sin vueltas" visual={<ApplicationFormMock />}>
          Pegá el link y el texto de la oferta. El match con tu CV se calcula mientras pegás y la postulación queda
          guardada con su estado.
        </ProductRow>
        <ProductRow label="Resumen" title="Mirá cómo avanza tu búsqueda" visual={<DashboardMock />} flip>
          El Resumen te muestra cuántas postulaciones enviaste este mes, cuántas siguen en curso y tu tasa de
          respuesta, con la evolución mes a mes.
        </ProductRow>
      </div>
    </section>
  );
}
