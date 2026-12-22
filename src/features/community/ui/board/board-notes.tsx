"use client";

import { useLayoutEffect, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import type { NoteView } from "../../domain/board";
import s from "./board.module.css";
import { corkTile } from "./cork";
import { handStyle, NotePaper, type PaperActions } from "./note-paper";

const TILT = [-1.1, 1.7, -2.1, 1.3, -1.5, 2.2, -1.9, 1.1, -2.4, 1.6];
const PINS = ["#e8452f", "#253ff6", "#f3f3ef", "#e8452f", "#1e1e1e"];
const GAP = 30;

/** Hangs the notes: shortest column first, never in a straight row. Reading order stays the order of the list. */
function hang(box: HTMLElement) {
  const width = box.clientWidth;
  if (!width) return;
  const columns = width < 560 ? 1 : width < 860 ? 2 : width < 1180 ? 3 : 4;
  const each = (width - GAP * (columns - 1)) / columns;
  const ends = columns === 1 ? [0] : [0, 22, 6, 30].slice(0, columns);
  box.querySelectorAll<HTMLElement>(":scope > [data-note]").forEach((el, i) => {
    const poster = el.dataset.kind === "cartel";
    const wide = poster && columns > 1;
    const narrow = columns === 1 && !poster;
    const own = wide ? each * 2 + GAP - 24 : narrow ? each * 0.9 : each;
    el.style.width = `${own}px`;
    const column = wide ? 0 : ends.indexOf(Math.min(...ends));
    const top = Math.max(0, wide ? Math.max(ends[0]!, ends[1]!) - 22 : ends[column]!);
    const left = narrow ? (i % 2 ? width - own : 0) : column * (each + GAP) + (wide ? 0 : [0, 7, -6, 4, -8][i % 5]! * (column ? 1 : 0.4));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    const end = top + el.offsetHeight + GAP + [6, 0, 12, 3][i % 4]!;
    ends[column] = end;
    if (wide) ends[1] = end;
  });
  box.style.height = `${Math.max(...ends) - GAP}px`;
}

const never = () => () => undefined;

export interface BoardNotesProps {
  notes: NoteView[];
  list: RefObject<HTMLUListElement | null>;
  actions: PaperActions;
  /** Notes that were just pinned, are coming off, or are in the hand. */
  fresh: number | null;
  leaving: number | null;
  held: number | null;
  pile: { behind: number; next: React.ReactNode };
  empty: React.ReactNode;
  after: React.ReactNode;
}

export function BoardNotes({ notes, list, actions, fresh, leaving, held, pile, empty, after }: BoardNotesProps) {
  const cork = useSyncExternalStore(never, corkTile, () => "");

  // After every render: what changed on a paper moves the ones below it.
  useLayoutEffect(() => {
    if (list.current) hang(list.current);
  });
  useLayoutEffect(() => {
    const box = list.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    // Watches the papers too: writing on one, or the handwriting arriving, changes its height.
    const observer = new ResizeObserver(() => hang(box));
    observer.observe(box.parentElement!);
    box.querySelectorAll("[data-note]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [list, notes]);

  return (
    <div className={s.board} style={{ backgroundImage: cork || undefined }}>
      {notes.length ? (
        <ul ref={list} className={s.pins} aria-label="Notas">
          {notes.map((note) => (
            <li
              key={note.id}
              data-note={note.id}
              data-kind={note.kind}
              className={[s.note, fresh === note.id && s.new, leaving === note.id && s.bye, held === note.id && s.away].filter(Boolean).join(" ")}
              style={{ "--r": `${note.kind === "cartel" ? -0.5 : TILT[note.id % 10]}deg`, "--p": PINS[note.id % 5], ...handStyle(note.author) } as CSSProperties}
              onClick={(e) => {
                // The paper itself can be picked up. Its buttons inside do the same for the keyboard.
                if ((e.target as Element).closest("a, button, textarea, input, label") || window.getSelection()?.toString()) return;
                actions.onHold(note);
              }}
            >
              <span data-pin className={s.pin} aria-hidden="true" />
              <NotePaper note={note} actions={actions} pile={note.kind === "cartel" ? pile : undefined} />
            </li>
          ))}
        </ul>
      ) : (
        empty
      )}
      {after}
    </div>
  );
}
