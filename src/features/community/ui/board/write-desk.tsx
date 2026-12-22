"use client";

import { useEffect, useRef, useState } from "react";
import { btn, btnCta } from "@/shared/ui/styles";
import { checkContact, checkNote, LIVE_MAX, MEMBER_KINDS, NOTE_MAX, type BoardView } from "../../domain/board";
import { ERROR_TEXT, KIND_LABEL } from "./board-copy";
import s from "./board.module.css";
import { handStyle, Portrait, Strips } from "./note-paper";

export interface NoteDraft {
  kind: (typeof MEMBER_KINDS)[number] | "cartel";
  text: string;
  hint: string;
  join: boolean;
  contact: string;
  /** ISO, or '' without a date. */
  at: string;
}

const PROMPT: Record<NoteDraft["kind"], string> = {
  logro: "¿Qué lograste?",
  ayuda: "¿Con qué necesitás una mano?",
  dato: "¿Qué te sirvió a vos?",
  plan: "¿Qué querés hacer con otros?",
  cartel: "Contales algo tuyo",
};
const SHEET: Record<NoteDraft["kind"], string> = { logro: s.sheet!, ayuda: s.notice!, dato: s.card!, plan: s.join!, cartel: s.poster! };
const WORDS: Record<NoteDraft["kind"], string> = { logro: s.hand!, ayuda: s.ask!, dato: s.txt!, plan: s.ask!, cartel: s.ask! };

/** `<input type="datetime-local">` speaks the reader's own time, without a zone. */
const toLocal = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Writing: you hold the real sheet, then it goes to the board. */
export function WriteDesk({ me, poster, replaces, busy, error, onPin, onClose }: {
  me: BoardView["me"] & { face: NonNullable<BoardView["me"]["face"]> };
  poster: boolean;
  /** The person already has a poster up, and this one takes its place. */
  replaces: boolean;
  busy: boolean;
  error: string | null;
  onPin: (draft: NoteDraft) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<NoteDraft>({ kind: poster ? "cartel" : "logro", text: "", hint: "", join: false, contact: me.contact, at: "" });
  const [opened] = useState(() => new Date());
  const set = (patch: Partial<NoteDraft>) => setDraft((old) => ({ ...old, ...patch }));
  const { kind } = draft;
  const dated = kind === "plan" || draft.join;
  const full = !poster && me.full;
  const ready = !full && checkNote(draft, opened) !== null;
  const wrongContact = kind === "ayuda" && draft.contact.trim() !== "" && !checkContact(draft.contact);

  useEffect(() => {
    const el = dialog.current!;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close?.();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="desk-title"
      className={`${s.dialog} ${s.desk}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form
        className={s.table}
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) onPin(draft);
        }}
      >
        <div>
          <h2 id="desk-title" className={s.title}>
            {poster ? "Escribir un cartel" : "¿Qué querés pegar?"}
          </h2>
          {poster ? (
            <>
              <p className={s.aside}>Un mensaje tuyo, no una tarea. Lo ve toda la comunidad {draft.join ? "hasta que pase la fecha" : "durante una semana"}.</p>
              {replaces ? <p className={s.aside}>Reemplaza a tu cartel anterior.</p> : null}
              <fieldset className={`${s.kinds} ${s.modes}`} aria-label="Qué puede hacer la gente">
                {[false, true].map((join) => (
                  <label key={String(join)}>
                    <input type="radio" name="join" checked={draft.join === join} onChange={() => set({ join })} />
                    {join ? "Que se sumen" : "Que me contesten"}
                  </label>
                ))}
              </fieldset>
            </>
          ) : (
            <fieldset className={s.kinds} aria-labelledby="desk-title">
              {MEMBER_KINDS.map((k) => (
                <label key={k}>
                  <input type="radio" name="kind" checked={kind === k} onChange={() => set({ kind: k })} />
                  <i className={s[k]} aria-hidden="true" />
                  {KIND_LABEL[k]}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        <div>
          <div className={s.note} style={{ ...handStyle(me.face), "--p": "#e8452f" } as React.CSSProperties}>
            <span className={s.pin} aria-hidden="true" />
            <div className={`${s.paper} ${SHEET[kind]}`}>
              <div className={WORDS[kind]}>
                <textarea
                  data-autofocus
                  rows={2}
                  maxLength={NOTE_MAX}
                  aria-label={PROMPT[kind]}
                  placeholder={PROMPT[kind]}
                  value={draft.text}
                  onChange={(e) => set({ text: e.target.value })}
                />
              </div>
              {poster ? (
                <textarea
                  className={s.hint}
                  rows={1}
                  maxLength={NOTE_MAX}
                  aria-label={draft.join ? "A qué los invitás" : "Qué les preguntás"}
                  placeholder={draft.join ? "¿A qué los invitás?" : "¿Qué les preguntás?"}
                  value={draft.hint}
                  onChange={(e) => set({ hint: e.target.value })}
                />
              ) : null}
              {dated ? (
                <label className={s.field}>
                  ¿Cuándo?
                  <input
                    type="datetime-local"
                    min={toLocal(opened)}
                    onChange={(e) => {
                      const at = new Date(e.target.value);
                      set({ at: Number.isNaN(at.getTime()) ? "" : at.toISOString() });
                    }}
                  />
                </label>
              ) : null}
              {kind === "ayuda" ? (
                <label className={s.field}>
                  ¿Dónde te pueden escribir?
                  <input
                    type="text"
                    maxLength={300}
                    placeholder="Tu LinkedIn o tu mail"
                    aria-describedby="contact-hint"
                    aria-invalid={wrongContact}
                    value={draft.contact}
                    onChange={(e) => set({ contact: e.target.value })}
                  />
                  <small id="contact-hint">{wrongContact ? "Tiene que ser un perfil de LinkedIn o un mail." : "Lo ve solo quien te dé una mano."}</small>
                </label>
              ) : null}
              <div className={`${s.by} ${s.sign2}`}>
                <Portrait who={me.face} />
                <span>
                  <b>{me.face.name}</b>
                  <span>{me.face.what}</span>
                </span>
              </div>
            </div>
            {kind === "ayuda" ? (
              <div className={s.strips} aria-hidden="true">
                <Strips gone={0} />
              </div>
            ) : null}
          </div>
          <div className={s.done}>
            <p role="alert">{error ?? (full ? ERROR_TEXT.full.replace("3", String(LIVE_MAX)) : "")}</p>
            <button type="submit" className={btnCta} disabled={!ready || busy}>
              Pegar en el corcho
            </button>
            <button type="button" className={btn} onClick={onClose}>
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
