import { TasksMock } from "./product-mockups";
import { SectionHead } from "./section-head";

const LOOP = [
  [
    "Agendás una sesión",
    "Elegís un horario libre en la Agenda de tu mentor/a y lo confirma. Hablan de dónde estás y qué sigue.",
  ],
  [
    "Te deja tareas concretas",
    "Después de la sesión te carga tareas con pasos en tu pestaña Tareas. Vas tildando cada paso y le mandás lo que te pide.",
  ],
  [
    "Te sigue de cerca",
    "Ve cómo avanzan tus postulaciones y tus tareas. Si pedís ayuda o te quedás sin movimiento, se entera y te escribe.",
  ],
] as const;

/**
 * The human side, right after the hero: a real person coaches the member, and the app closes the loop
 * session -> tasks -> follow-up. The sequence is a cycle, so the numbers carry information.
 */
export function CoachingSection() {
  return (
    <section id="acompanamiento" className="lp-section lp-band-soft">
      <div className="lp-container grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-20">
        <div className="min-w-0">
          <SectionHead label="Acompañamiento" title="Una persona te acompaña en cada paso">
            Tu mentor/a conoce el mercado IT y sigue tu búsqueda con vos. La herramienta ordena los datos; las
            decisiones las charlan entre personas.
          </SectionHead>
          <ol className="lp-reveal mt-12 grid gap-7">
            {LOOP.map(([title, text], i) => (
              <li key={title} className="lp-loop">
                <span aria-hidden="true" className="lp-label">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[1.375rem] font-bold tracking-[-0.02em]">{title}</h3>
                  <p className="mt-1.5 max-w-[34rem] leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lp-reveal min-w-0">
          <TasksMock />
        </div>
      </div>
    </section>
  );
}
