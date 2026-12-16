"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmptyState, Notice } from "@/shared/ui/primitives";
import { btn, btnPrimary } from "@/shared/ui/styles";
import { EVENTS_PATH } from "../domain/paths";
import { whenLabel, whereLabel, type EventView } from "../domain/event";
import { removeEvent, saveEvent, setHostGoing, type EventError, type EventsResult } from "../infrastructure/event-actions";
import { EventPicture } from "./event-card";
import { EventEditor } from "./event-editor";

const ERROR_TEXT: Record<EventError, string> = {
  unauthorized: "Tu sesión terminó. Volvé a entrar para cargar eventos.",
  invalid: "Hay algún dato para corregir.",
  invalid_image: "No pudimos guardar esa imagen. Probá con otra.",
  not_found: "Ese evento ya no existe. Recargá la página.",
  failed: "No pudimos guardar. Intentá de nuevo.",
};

/** The owner's events: the list, and the form that takes its place to add or edit one. */
export function OwnerEventsContainer({ initial, today }: { initial: EventView[]; today: string }) {
  const [events, setEvents] = useState(initial);
  const [editing, setEditing] = useState<EventView | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // The form and the list replace each other: the focus goes to the title of what is now on screen.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [editing]);

  const show = (next: EventView | "new" | null) => {
    moved.current = true;
    setError(null);
    setDone("");
    setEditing(next);
  };

  const run = async (action: Promise<EventsResult>, message: string, close = false) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setDone("");
    const result = await action.catch(() => ({ ok: false, error: "failed" }) as const);
    if (result.ok) {
      setEvents(result.events);
      if (close) show(null);
      setDone(message);
    } else setError(ERROR_TEXT[result.error]);
    setBusy(false);
  };

  const heading = (text: string) => (
    <h1 ref={title} tabIndex={-1} className="text-2xl font-extrabold outline-none!">
      {text}
    </h1>
  );

  if (editing) {
    const event = editing === "new" ? null : editing;
    return (
      <div className="pt-6">
        <div className="mb-6">{heading(event ? "Editar evento" : "Nuevo evento")}</div>
        <EventEditor
          event={event}
          today={today}
          busy={busy}
          error={error}
          onSave={(input) => void run(saveEvent(input), event ? "Cambios guardados" : "Evento publicado", true)}
          onCancel={() => show(null)}
          onDelete={() => event && void run(removeEvent(event.id), "Evento eliminado", true)}
        />
      </div>
    );
  }

  const add = (
    <button type="button" className={btnPrimary} onClick={() => show("new")}>
      Agregar evento
    </button>
  );

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          {heading("Eventos")}
          <p className="mt-1 max-w-[65ch] text-muted">
            Se ven en la{" "}
            <Link href={EVENTS_PATH} className="font-semibold text-ink underline underline-offset-2 hover:text-accent">
              página pública
            </Link>
            , en la landing y en la aplicación. Los que ya pasaron se ocultan solos.
          </p>
        </div>
        {events.length ? add : null}
      </div>
      <div aria-live="polite" className="mb-4 empty:hidden">
        {error ? <Notice tone="warn">{error}</Notice> : done ? <Notice tone="info">{done}</Notice> : null}
      </div>
      {events.length === 0 ? (
        <EmptyState title="Cargá el primer evento">
          <p className="mb-4">Con el nombre, la fecha, el lugar y el link alcanza. La imagen es opcional.</p>
          {add}
        </EmptyState>
      ) : (
        <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
          {events.map((e) => (
            <li key={e.id} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-5 gap-y-3 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)_auto]">
              <EventPicture event={e} size="thumb" frame="border-bg" className="rounded-control" />
              <div className="min-w-0">
                <h2 className="break-words text-lg font-bold leading-snug">{e.name}</h2>
                <p className="break-words text-muted">
                  {whenLabel(e)}. {whereLabel(e)}
                </p>
                <p>{e.going ? `${e.going === 1 ? "Va" : "Van"} ${e.going}` : "Nadie se anotó todavía"}</p>
              </div>
              <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1">
                <button
                  type="button"
                  className={btn}
                  disabled={busy}
                  aria-label={`${e.hostGoing ? "Ya no voy" : "Yo voy"}: ${e.name}`}
                  onClick={() => void run(setHostGoing(e.id, !e.hostGoing), e.hostGoing ? "Sacamos la ranita del evento" : "La ranita ya aparece en el evento")}
                >
                  {e.hostGoing ? "Ya no voy" : "Yo voy"}
                </button>
                <button type="button" className={btn} aria-label={`Editar: ${e.name}`} onClick={() => show(e)}>
                  Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
