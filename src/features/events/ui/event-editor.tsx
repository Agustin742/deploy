"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { shrinkImage } from "@/shared/lib/shrink-image";
import { Notice } from "@/shared/ui/primitives";
import { btn, btnDanger, btnGhostDanger, btnPrimary, input, row } from "@/shared/ui/styles";
import { checkEvent, MAX_LINK, MAX_NAME, MAX_PLACE, type EventField, type EventFields, type EventIssue, type EventView } from "../domain/event";
import type { SaveEventInput } from "../infrastructure/event-actions";
import { EventCard } from "./event-card";

const ISSUE_TEXT: Record<EventField, Partial<Record<EventIssue, string>>> = {
  name: { missing: "Falta el nombre", long: `Hasta ${MAX_NAME} caracteres` },
  date: { missing: "Falta la fecha", invalid: "Esa fecha no existe", past: "Esa fecha ya pasó" },
  time: { invalid: "Esa hora no existe" },
  place: { missing: "Falta la ciudad o el lugar", long: `Hasta ${MAX_PLACE} caracteres` },
  link: { missing: "Falta el link", invalid: "El link tiene que empezar con https://", long: `Hasta ${MAX_LINK} caracteres` },
};
const ORDER: EventField[] = ["name", "date", "time", "place", "link"];

const EMPTY: EventFields = { name: "", date: "", time: "", online: false, place: "", link: "", hostGoing: true };

export interface EventEditorProps {
  /** The event being edited, or null for a new one. */
  event: EventView | null;
  today: string;
  busy: boolean;
  /** Message of the last failed save. */
  error: string | null;
  onSave: (input: SaveEventInput) => void;
  onCancel: () => void;
  onDelete: () => void;
}

function Choice({ legend, options, value, onChange, children }: {
  legend: string;
  options: readonly [label: string, value: boolean][];
  value: boolean;
  onChange: (value: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className={row}>
        {options.map(([label, v]) => (
          <button key={label} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`${btn} aria-pressed:border-ink aria-pressed:bg-ink! aria-pressed:text-bg`}>
            {label}
          </button>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

/** The owner's form, with the card as everyone will see it beside it. */
export function EventEditor({ event, today, busy, error, onSave, onCancel, onDelete }: EventEditorProps) {
  const [fields, setFields] = useState<EventFields>(() =>
    event ? { name: event.name, date: event.date, time: event.time, online: event.online, place: event.place, link: event.link, hostGoing: event.hostGoing } : EMPTY,
  );
  const [image, setImage] = useState<string | null>(event?.image ?? null);
  const [imageFailed, setImageFailed] = useState(false);
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();

  const set = <K extends keyof EventFields>(key: K, value: EventFields[K]) => setFields((f) => ({ ...f, [key]: value }));
  const { issues } = checkEvent(fields, today);
  const issueOf = (key: EventField) => (tried && issues[key] ? ISSUE_TEXT[key][issues[key]] : undefined);

  const field = (key: EventField, props: { type?: string; placeholder?: string; maxLength?: number; "aria-label"?: string }) => {
    const issue = issueOf(key);
    return (
      <>
        <input
          name={key}
          className={`${input} mt-1.5 min-h-11 font-normal`}
          value={fields[key]}
          onChange={(e) => set(key, e.target.value)}
          aria-invalid={issue ? true : undefined}
          aria-describedby={issue ? `${id}-${key}` : undefined}
          {...props}
        />
        {issue ? (
          <span id={`${id}-${key}`} className="mt-1 block text-small font-normal text-bad">
            {issue}
          </span>
        ) : null}
      </>
    );
  };

  const pick = async (chosen: File | undefined) => {
    if (!chosen) return;
    setImageFailed(false);
    try {
      setImage(await shrinkImage(chosen));
    } catch {
      setImageFailed(true);
    }
    // The same file can be chosen again after removing it.
    if (file.current) file.current.value = "";
  };

  const submit = () => {
    setTried(true);
    const first = ORDER.find((key) => issues[key]);
    if (first) return form.current?.querySelector<HTMLInputElement>(`[name=${first}]`)?.focus();
    const before = event?.image ?? null;
    onSave({ ...fields, ...(event ? { id: event.id } : {}), ...(image === before ? {} : { image }) });
  };

  const going = (event ? event.going - (event.hostGoing ? 1 : 0) : 0) + (fields.hostGoing ? 1 : 0);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
      <form
        ref={form}
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="font-semibold">¿Cómo se llama?{field("name", { maxLength: MAX_NAME })}</label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="font-semibold">¿Qué día?{field("date", { type: "date" })}</label>
          <label className="font-semibold">¿A qué hora?{field("time", { type: "time" })}</label>
        </div>
        <Choice legend="¿Dónde es?" options={[["Presencial", false], ["Online", true]]} value={fields.online} onChange={(v) => set("online", v)}>
          {fields.online ? null : field("place", { placeholder: "Ciudad o lugar", "aria-label": "Ciudad o lugar", maxLength: MAX_PLACE })}
        </Choice>
        <label className="font-semibold">Link del evento{field("link", { type: "url", placeholder: "https://…", maxLength: MAX_LINK })}</label>
        <div>
          <p className="mb-1.5 font-semibold">Imagen (opcional)</p>
          <input ref={file} type="file" accept="image/*" hidden aria-label="Imagen del evento" onChange={(e) => void pick(e.target.files?.[0])} />
          <div className={row}>
            <button type="button" className={btn} onClick={() => file.current?.click()}>
              {image ? "Cambiar imagen" : "Elegir imagen"}
            </button>
            {image ? (
              <button type="button" className={btnGhostDanger} onClick={() => setImage(null)}>
                Quitar
              </button>
            ) : (
              <span className="text-small text-muted">Si no hay, se muestra la fecha en grande</span>
            )}
          </div>
          <p aria-live="polite" className="mt-1 text-small text-bad empty:hidden">
            {imageFailed ? "No pudimos abrir esa imagen. Probá con un JPG o un PNG." : ""}
          </p>
        </div>
        <Choice legend="¿Vas a ir?" options={[["Sí, voy", true], ["No voy", false]]} value={fields.hostGoing} onChange={(v) => set("hostGoing", v)} />
        <div aria-live="polite" className="empty:hidden">
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
        <div className={row}>
          <button type="submit" className={btnPrimary} disabled={busy}>
            {event ? "Guardar cambios" : "Publicar evento"}
          </button>
          <button type="button" className={btn} onClick={onCancel}>
            Cancelar
          </button>
          {event && !confirming ? (
            <button type="button" className={btnGhostDanger} onClick={() => setConfirming(true)}>
              Eliminar evento
            </button>
          ) : null}
        </div>
        {event && confirming ? (
          <div className={row}>
            <span>¿Eliminar este evento?</span>
            <button type="button" className={btnDanger} disabled={busy} onClick={onDelete}>
              Sí, eliminar
            </button>
            <button type="button" className={btn} onClick={() => setConfirming(false)}>
              No, dejarlo
            </button>
          </div>
        ) : null}
      </form>
      <aside className="lg:sticky lg:top-5" aria-label="Así se va a ver">
        <p className="mb-2 font-semibold">Así se va a ver</p>
        <EventCard event={{ ...fields, id: 0, image, going }}>
          <span className={btn} aria-hidden="true">
            Ver el evento
          </span>
        </EventCard>
      </aside>
    </div>
  );
}
