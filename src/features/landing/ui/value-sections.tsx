import type { ReactNode } from "react";
import { ApplicationFormMock, DashboardMock, RemindersMock } from "./product-mockups";

const MORE = [
  ["Plan semanal y mensual", "Objetivos SMART para saber qué hacer cada semana."],
  ["Tu CV en PDF, listo para los filtros ATS", "Una columna, texto real, para que los sistemas de selección lo lean bien."],
  ["Red, visibilidad y entrevistas", "Registro de tus contactos, tu actividad en LinkedIn y cómo preparás cada entrevista."],
  ["Buzón de sugerencias", "Contanos qué te gustaría que tenga la herramienta."],
] as const;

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
        <ProductRow label="Pendientes" title="Preguntas cortas que mantienen todo al día" visual={<RemindersMock />}>
          Según el estado y el tiempo de cada postulación, la app te pregunta lo que importa: si te postulaste, si te
          respondieron, cómo te fue en la entrevista. Respondés con un toque y el estado se actualiza. Si aparece algo
          nuevo, te llega un email.
        </ProductRow>

        <div className="lp-reveal grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <h3 id="mas-funciones" className="lp-title-xl">
            También en la herramienta
          </h3>
          <ul aria-labelledby="mas-funciones" className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
            {MORE.map(([title, text]) => (
              <li key={title} className="border-b border-line py-6">
                <b className="font-display text-[1.25rem] font-bold tracking-[-0.02em]">{title}</b>
                <p className="mt-1.5 leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
