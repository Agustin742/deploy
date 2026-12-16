"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, Notice } from "@/shared/ui/primitives";
import { btn, btnPrimary } from "@/shared/ui/styles";
import type { MyEventView } from "../domain/event";
import { loadEvents, setGoing } from "../infrastructure/event-actions";
import { EventCard, eventGrid, EventLink } from "./event-card";

const answered = (e: MyEventView, mine: boolean): MyEventView => (e.mine === mine ? e : { ...e, mine, going: e.going + (mine ? 1 : -1) });

/** Where members and admins see the events and say "Voy". */
export function AttendEventsContainer({ heading }: { heading: ReactNode }) {
  const [events, setEvents] = useState<MyEventView[] | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    loadEvents()
      .then((result) => {
        if (!live) return;
        if (result.ok) setEvents(result.events);
        else setError("load");
      })
      .catch(() => live && setError("load"));
    return () => {
      live = false;
    };
  }, []);

  const toggle = async (event: MyEventView) => {
    if (saving !== null) return;
    const mine = !event.mine;
    const put = (value: boolean) => setEvents((list) => list?.map((e) => (e.id === event.id ? answered(e, value) : e)) ?? null);
    setSaving(event.id);
    setError(null);
    // The button answers at once; a failed save puts it back.
    put(mine);
    const result = await setGoing(event.id, mine).catch(() => ({ ok: false }) as const);
    if (result.ok) setEvents(result.events);
    else {
      put(event.mine);
      setError("save");
    }
    setSaving(null);
  };

  return (
    <>
      {heading}
      <div aria-live="polite" className="mb-4 empty:hidden">
        {error ? (
          <Notice tone="warn">{error === "load" ? "No pudimos cargar los eventos. Probá de nuevo en un rato." : "No pudimos guardar tu respuesta. Intentá de nuevo."}</Notice>
        ) : null}
      </div>
      {events === null ? (
        error ? null : <p className="text-muted">Cargando…</p>
      ) : events.length === 0 ? (
        <EmptyState title="No hay eventos por ahora">Cuando se sume uno, lo vas a ver acá.</EmptyState>
      ) : (
        <ul className={eventGrid}>
          {events.map((e) => (
            <li key={e.id}>
              <EventCard event={e}>
                <button type="button" aria-pressed={e.mine} aria-label={`Voy: ${e.name}`} onClick={() => void toggle(e)} className={e.mine ? "btn btn-cta" : btnPrimary}>
                  {e.mine ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12 5 5L20 7" />
                    </svg>
                  ) : null}
                  Voy
                </button>
                <EventLink event={e} className={btn} />
              </EventCard>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
