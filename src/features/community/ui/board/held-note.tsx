"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { NoteView } from "../../domain/board";
import { dayText } from "./board-copy";
import s from "./board.module.css";
import { all, isCalm, pickUp, pinAgain, putBack, sheetOf } from "./motion";
import { handStyle, NotePaper, type PaperActions } from "./note-paper";

/** Where the note hangs on the board. */
const placeOf = (board: RefObject<HTMLElement | null>, id: number) => board.current?.querySelector<HTMLElement>(`[data-note="${id}"]`) ?? null;

const settle = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });

/** A note taken off the board to read all of it. It comes from its place and goes back to it. */
export function HeldNote({ note, board, helping, actions, onClosed }: { note: NoteView; board: RefObject<HTMLElement | null>; helping: boolean; actions: PaperActions; onClosed: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lift = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const loose = useRef<HTMLSpanElement>(null);
  /** Done once the paper is in the hand. */
  const lifted = useRef<Promise<void>>(Promise.resolve());
  const leaving = useRef(false);
  const [coming, setComing] = useState(true);

  useLayoutEffect(() => {
    const el = dialog.current!;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    el.focus({ preventScroll: true });
    el.scrollTop = 0;
    const from = placeOf(board, note.id);
    if (from) lift.current!.style.width = `${sheetOf(from).offsetWidth || 340}px`;
    let live = true;
    const arrive = () => {
      if (!live) return;
      setComing(false);
      settle(el);
    };
    if (!from || isCalm()) {
      queueMicrotask(arrive);
      return () => {
        live = false;
        el.close?.();
      };
    }
    const runs = pickUp(from, { held: paper.current!, veil: veil.current!, under: under.current! }, loose.current!);
    lifted.current = all(runs).then(arrive);
    return () => {
      live = false;
      runs.forEach((run) => run.cancel());
      el.close?.();
    };
  }, [board, note.id]);

  // The private line is asked for once the paper is in the hand.
  useEffect(() => {
    if (helping && !coming) settle(dialog.current!);
  }, [helping, coming]);

  const close = async () => {
    if (leaving.current) return;
    leaving.current = true;
    // Asked for while the paper is still coming up: it gets here first, then goes back.
    await lifted.current;
    if (!dialog.current) return;
    const to = placeOf(board, note.id);
    if (to && !isCalm()) {
      dialog.current.scrollTop = 0;
      await all(putBack(to, { held: paper.current!, veil: veil.current!, under: under.current! }));
      requestAnimationFrame(() => pinAgain(to));
    }
    onClosed();
  };

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={`Nota de ${note.author.name}`}
      className={`${s.dialog} ${s.held}`}
      onCancel={(e) => {
        e.preventDefault();
        void close();
      }}
      onClose={() => {
        // A second Escape closes it without asking; the board has to know.
        if (dialog.current && !dialog.current.open) onClosed();
      }}
      onClick={(e) => {
        if (!(e.target as Element).closest("[data-held], [data-under]")) void close();
      }}
    >
      <div ref={veil} className={s.veil} />
      <div className={s.grip}>
        <div ref={lift} className={s.lift}>
          <div ref={paper} data-held data-coming={coming || undefined} className={s.note} style={handStyle(note.author)}>
            <NotePaper note={note} actions={actions} inHand helping={helping} />
          </div>
        </div>
        <div ref={under} data-under className={s.under}>
          <p>Se despega solo el {dayText(note.endsAt)}.</p>
          <button type="button" onClick={() => void close()}>
            Volver al corcho
          </button>
        </div>
      </div>
      {coming ? <span ref={loose} className={`${s.pin} ${s.loose}`} aria-hidden="true" /> : null}
    </dialog>
  );
}
