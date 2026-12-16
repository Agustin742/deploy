import Image from "next/image";
import type { ReactNode } from "react";
import { BrandMark } from "@/shared/ui/brand-mark";
import { dateParts, goingLabel, HOST_NAME, whenLabel, whereLabel, type EventView } from "../domain/event";

export type PictureSize = "thumb" | "card" | "lead";

const frogSize: Record<PictureSize, string> = {
  thumb: "-bottom-2 -right-2 size-9 border-[3px]",
  card: "-bottom-5 right-3.5 size-[68px] border-4",
  lead: "-bottom-7 right-6 size-[88px] border-[6px] lg:size-[104px]",
};
const dateSize: Record<PictureSize, string> = { thumb: "text-2xl", card: "text-6xl", lead: "text-7xl lg:text-8xl" };

/**
 * The event's image, or its date in big when it has none. The frog says at a glance that the host goes;
 * it is decorative because the card says it in words. `frame` is the color around the frog.
 */
export function EventPicture({ event, size = "card", frog = event.hostGoing, frame = "border-surface", className = "rounded-card" }: {
  event: Pick<EventView, "image" | "date" | "hostGoing">;
  size?: PictureSize;
  frog?: boolean;
  frame?: string;
  className?: string;
}) {
  const date = dateParts(event.date);
  return (
    <div className={`relative aspect-video bg-soft ${className}`}>
      {event.image ? (
        // Already shrunk in the browser of whoever uploaded it.
        <Image src={event.image} alt="" fill unoptimized className="rounded-[inherit] object-cover" />
      ) : (
        <div aria-hidden="true" className={`event-date flex h-full flex-col justify-center rounded-[inherit] bg-accent p-[8%] font-display font-extrabold leading-[0.9] tracking-[-0.03em] text-accent-ink ${dateSize[size]}`}>
          {date ? date.day : "00"}
          <span className="text-[0.42em] tracking-[-0.01em]">{date ? date.month : "mes"}</span>
        </div>
      )}
      {frog ? <BrandMark className={`absolute rounded-full bg-lime ${frame} ${frogSize[size]}`} /> : null}
    </div>
  );
}

/** Who goes: the host by name, everyone else only as a number. */
export function EventCompany({ event }: { event: Pick<EventView, "hostGoing" | "going"> }) {
  return (
    <>
      {event.hostGoing ? <p className="font-bold">Va {HOST_NAME}</p> : null}
      {/* With only the host going, the number would just repeat the line above. */}
      {event.going > (event.hostGoing ? 1 : 0) ? <p>{goingLabel(event.going)}</p> : null}
    </>
  );
}

export function EventLink({ event, className }: { event: Pick<EventView, "link" | "name">; className: string }) {
  return (
    <a href={event.link} target="_blank" rel="noopener noreferrer" aria-label={`Ver el evento: ${event.name}`} className={className}>
      Ver el evento
    </a>
  );
}

/** One event. `framed` draws the card's box (the app); the public page leaves it open. */
export function EventCard({ event, framed = true, children }: { event: EventView; framed?: boolean; children: ReactNode }) {
  return (
    <article className={`flex h-full min-w-0 flex-col ${framed ? "rounded-card border border-[color-mix(in_srgb,var(--ink)_20%,var(--bg))] bg-surface" : ""}`}>
      <EventPicture event={event} frame={framed ? "border-surface" : "border-bg"} className={framed ? "rounded-t-[11px]" : "rounded-card"} />
      <div className={`flex flex-1 flex-col items-start ${framed ? "p-[18px] pt-4" : "pt-4"}`}>
        <p className={`font-bold ${event.hostGoing ? "pr-[90px]" : ""}`}>{whenLabel(event) || "Fecha"}</p>
        <h3 className="mb-1.5 mt-1 max-w-full break-words text-xl font-extrabold leading-tight">{event.name || "Nombre del evento"}</h3>
        <p className="max-w-full break-words text-muted">{whereLabel(event) || "Lugar"}</p>
        <div className="mb-4 mt-2.5 grid gap-0.5">
          <EventCompany event={event} />
        </div>
        <div className="mt-auto flex flex-wrap gap-2">{children}</div>
      </div>
    </article>
  );
}

export const eventGrid = "m-0 grid list-none gap-4 p-0 grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]";
