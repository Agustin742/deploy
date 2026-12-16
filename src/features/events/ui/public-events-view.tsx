import Link from "next/link";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { buttonClass } from "@/shared/ui/styles";
import { HOST_FIRST_NAME, whenLabel, whereLabel, type EventView } from "../domain/event";
import { EventCard, EventCompany, EventLink, EventPicture } from "./event-card";

/** The public page: the next event in big, the later ones as cards. `events` is null when they could not be read. */
export function PublicEventsView({ events }: { events: EventView[] | null }) {
  const [next, ...later] = events ?? [];
  const intro = next
    ? `Charlas y encuentros de tecnología donde vas a cruzarte con gente de Somos Deploy. La ranita marca a los que va ${HOST_FIRST_NAME}.`
    : events
      ? "Todavía no hay fechas nuevas. Cuando sumemos un evento, lo vas a ver acá."
      : "No pudimos cargar los eventos. Probá de nuevo en un rato.";
  return (
    <>
      <p className="mt-4 max-w-[56ch] text-[1.1875rem] text-muted">{intro}</p>
      {next ? (
        <>
          <article className="grid items-center gap-11 pb-16 pt-10 lg:grid-cols-[7fr_5fr]">
            <EventPicture event={next} size="lead" frame="border-bg" />
            <div className="min-w-0">
              <p className="text-[1.1875rem] font-bold">{whenLabel(next)}</p>
              <h2 className="mb-2.5 mt-2 break-words text-[clamp(1.75rem,3.6vw,2.625rem)] font-extrabold leading-[1.1] tracking-[-0.02em]">{next.name}</h2>
              <p className="break-words text-base text-muted">{whereLabel(next)}</p>
              <div className="mb-6 mt-5 grid gap-1 text-lg">
                <EventCompany event={next} />
              </div>
              <EventLink event={next} className={buttonClass("cta")} />
            </div>
          </article>
          {later.length ? (
            <section aria-labelledby="later-title" className="border-t border-line-strong pb-16 pt-11">
              <h2 id="later-title" className="mb-6 text-title font-extrabold">
                Más adelante
              </h2>
              <ul className="m-0 grid list-none gap-x-7 gap-y-11 p-0 text-base grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))]">
                {later.map((e) => (
                  <li key={e.id}>
                    <EventCard event={e} framed={false}>
                      <EventLink event={e} className={buttonClass()} />
                    </EventCard>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div className="mb-20 flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5 rounded-hero bg-soft px-7 py-6 text-lg">
            <p>¿Ya sos parte de Somos Deploy? Entrá y avisá a cuáles vas.</p>
            <Link href={`${APP_PATH}?tab=eventos`} className={buttonClass()}>
              Ingresar
            </Link>
          </div>
        </>
      ) : null}
    </>
  );
}
