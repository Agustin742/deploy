"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BrandMark } from "@/shared/ui/brand-mark";
import { buttonClass } from "@/shared/ui/styles";
import { companyLabel, dayLabel, type EventView } from "../domain/event";
import { EVENTS_PATH } from "../domain/paths";
import { EventPicture } from "./event-card";

/** The landing's invitation to the events page: the next three as a hand of cards. Nothing without events. */
export function EventsBanner({ events }: { events: EventView[] }) {
  const root = useRef<HTMLDivElement>(null);

  // The cards open once, when the banner comes into view. They are open by default, so nothing depends on this.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined" || typeof matchMedia === "undefined") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("is-closed");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.remove("is-closed");
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.classList.remove("is-closed");
    };
  }, []);

  const [next] = events;
  if (!next) return null;
  const shown = events.slice(0, 3);
  return (
    <aside aria-label="Eventos" className="lp-container lp-invite-wrap">
      <div ref={root} className="lp-invite">
        <div>
          <h2>Hacé networking con la comunidad</h2>
          <p className="lp-invite-lead">Mirá a qué eventos vamos y encontrate con nosotros ahí.</p>
          <Link href={EVENTS_PATH} className={buttonClass("cta")}>
            Ver los eventos
          </Link>
          <p className="lp-invite-next">
            <b>
              El próximo: {dayLabel(next.date)}, {next.online ? "online" : next.place}.
            </b>{" "}
            {companyLabel(next)}
          </p>
        </div>
        <div className="lp-hand" data-cards={shown.length} aria-hidden="true">
          {shown.map((e) => (
            <div key={e.id} className="lp-held">
              <EventPicture event={e} frog={false} className="rounded-[14px]" />
            </div>
          ))}
          {shown.some((e) => e.hostGoing) ? <BrandMark className="lp-frog" /> : null}
        </div>
      </div>
    </aside>
  );
}
