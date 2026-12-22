"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Notice } from "@/shared/ui/primitives";
import { btn, btnCta } from "@/shared/ui/styles";
import type { BoardNews, BoardView, NoteView } from "../../domain/board";
import {
  answerNote, loadBoard, markNewsSeen, pinNote, pinOffer, removeAnswer, removeNote, skipOffer, solveNote, withdrawAnswer, type BoardResult,
} from "../../infrastructure/board-actions";
import { ERROR_TEXT, firstName, joinNames } from "./board-copy";
import { BoardNotes } from "./board-notes";
import s from "./board.module.css";
import { handFonts } from "./fonts";
import { HeldNote } from "./held-note";
import { flipAway, isCalm } from "./motion";
import type { PaperActions } from "./note-paper";
import { WriteDesk } from "./write-desk";

/** Enough pages to reach any note of a member, who may keep three. */
const EVERY_PAGE = 50;
const FALL_MS = 520;

const newsText = ({ cheers, joined }: BoardNews) =>
  [
    cheers ? (cheers === 1 ? "A una persona le gustó lo que pegaste." : `A ${cheers} personas les gustó lo que pegaste.`) : "",
    joined ? (joined === 1 ? "Una persona respondió a tu invitación." : `${joined} personas respondieron a tu invitación.`) : "",
  ]
    .filter(Boolean)
    .join(" ");

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The community corkboard: short notes, each answered with a gesture and each leading to its author. */
export function BoardContainer({ heading, onPerson, onEditProfile }: { heading: ReactNode; onPerson: (id: number) => void; onEditProfile: () => void }) {
  const [board, setBoard] = useState<BoardView | null>(null);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [front, setFront] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const [helping, setHelping] = useState(false);
  const [desk, setDesk] = useState<"note" | "poster" | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [focusOn, setFocusOn] = useState<{ id: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const working = useRef(false);

  const all = board ? [...board.posters, ...board.notes] : [];
  const find = (id: number | null) => all.find((n) => n.id === id) ?? null;

  useEffect(() => {
    let live = true;
    void loadBoard(1)
      .catch(() => ({ ok: false, error: "failed" }) as const)
      .then((result) => {
        if (!live) return;
        if (result.ok) setBoard(result.board);
        else setError(result.error === "unauthorized" ? ERROR_TEXT.unauthorized : "No pudimos cargar el corcho. Probá de nuevo en un rato.");
      });
    return () => {
      live = false;
    };
  }, []);

  /** One change at a time; the server answers with the whole board, so what is shown is always what is stored. */
  const run = async (action: () => Promise<BoardResult>, done = ""): Promise<BoardView | null> => {
    if (working.current) return null;
    working.current = true;
    setBusy(true);
    setError(null);
    setSaid("");
    const result = await action().catch(() => ({ ok: false, error: "failed" }) as const);
    working.current = false;
    setBusy(false);
    if (!result.ok) {
      setError(ERROR_TEXT[result.error]);
      return null;
    }
    setBoard(result.board);
    setSaid(done);
    return result.board;
  };

  /** The button that was used may be gone: once the change is on screen, the focus stays on the same paper. */
  const keepFocus = (id: number) => setFocusOn({ id });
  useEffect(() => {
    if (!focusOn || (document.activeElement !== document.body && document.activeElement?.tagName !== "DIALOG")) return;
    const place = root.current?.querySelector("dialog[open] [data-held]") ?? root.current?.querySelector(`[data-note="${focusOn.id}"]`);
    (place?.querySelector<HTMLElement>("button[data-hold]") ?? place?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
  }, [focusOn]);

  const show = (id: number) => {
    const smooth = !isCalm();
    requestAnimationFrame(() => root.current?.querySelector(`[data-note="${id}"]`)?.scrollIntoView?.({ block: "center", behavior: smooth ? "smooth" : "auto" }));
  };

  const pinned = (before: NoteView[], after: BoardView) => {
    const old = new Set(before.map((n) => n.id));
    const added = [...after.posters, ...after.notes].find((n) => n.mine && !old.has(n.id));
    if (!added) return;
    if (added.kind === "cartel") setFront(after.posters.indexOf(added));
    setFresh(added.id);
    show(added.id);
  };

  const pin = async (action: () => Promise<BoardResult>) => {
    const before = all;
    const after = await run(action, "Nota pegada en el corcho");
    if (!after) return;
    setDesk(null);
    pinned(before, after);
  };

  const takeDown = async (note: NoteView, action: () => Promise<BoardResult>, done: string) => {
    if (working.current) return;
    setHeld(null);
    setLeaving(note.id);
    // The paper falls while the server answers, and comes back if it could not be taken down.
    await run(async () => (await Promise.all([action(), wait(isCalm() ? 0 : FALL_MS)]))[0], done);
    setLeaving(null);
  };

  const actions: PaperActions = {
    canTakePart: Boolean(board?.me.published),
    meId: board?.me.face?.id ?? null,
    busy,
    onPerson: (id) => {
      // A note left open under the profile would be a modal nobody sees, and the page would not answer.
      setHeld(null);
      setHelping(false);
      onPerson(id);
    },
    onHold: (note) => {
      if (held !== null) return;
      setHelping(false);
      setHeld(note.id);
    },
    onAnswer: async (note, text = "") => {
      const done = note.kind === "ayuda" ? `${firstName(note.author.name)} recibió tu papelito` : note.kind === "cartel" && !note.join ? "Respuesta pegada" : "";
      if (await run(() => answerNote(note.id, text, pages), done)) keepFocus(note.id);
    },
    onWithdraw: async (note) => {
      setHelping(false);
      if (await run(() => withdrawAnswer(note.id, pages))) keepFocus(note.id);
    },
    onHelp: (note) => {
      setHelping(true);
      setHeld(note.id);
    },
    onStopHelping: () => {
      setHelping(false);
      if (held !== null) keepFocus(held);
    },
    onRemove: (note) => void takeDown(note, () => removeNote(note.id, pages), "Nota despegada"),
    onSolve: (note) => void takeDown(note, () => solveNote(note.id, pages), "Nota despegada"),
    onRemoveAnswer: async (note, answer) => {
      if (await run(() => removeAnswer(note.id, answer.who.id, pages), "Respuesta quitada")) keepFocus(note.id);
    },
  };

  const readHands = async (news: BoardNews) => {
    const reach = find(news.helpNoteId) ? pages : EVERY_PAGE;
    const after = await run(() => markNewsSeen(news.until, reach));
    if (!after || news.helpNoteId === null) return;
    setPages(reach);
    if (after.notes.some((n) => n.id === news.helpNoteId)) {
      root.current?.querySelector(`[data-note="${news.helpNoteId}"]`)?.scrollIntoView?.({ block: "center" });
      setHelping(false);
      setHeld(news.helpNoteId);
    }
  };

  const posters = board?.posters ?? [];
  const at = posters.length ? front % posters.length : 0;
  const following = posters[(at + 1) % posters.length];
  const nextPoster = () => {
    const go = () => {
      setFresh(null);
      setFront(at + 1);
    };
    const now = list.current?.querySelector<HTMLElement>('[data-kind="cartel"]');
    if (!now || isCalm()) go();
    else void flipAway(now, s.ghost!, go);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>("[data-next]")?.focus({ preventScroll: true }));
  };
  const heldNote = find(held);
  const me = board?.me;
  const photo = me?.face?.photo;

  return (
    <div ref={root} className={`${s.root} ${handFonts}`}>
      <div className="mb-5 mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5">
        {heading}
        {me ? (
          <div className={`${s.do} max-sm:w-full max-sm:*:flex-1`}>
            {me.published ? (
              <>
                {me.staff ? (
                  <button type="button" className={btn} onClick={() => setDesk("poster")}>
                    Escribir un cartel
                  </button>
                ) : null}
                <button type="button" className={btnCta} onClick={() => setDesk("note")}>
                  Pegar una nota
                </button>
              </>
            ) : (
              <button type="button" className={btnCta} onClick={onEditProfile}>
                Armar mi perfil para pegar notas
              </button>
            )}
          </div>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
      <div role="alert" className="mb-4 empty:hidden">
        {error && !desk ? <Notice tone="warn">{error}</Notice> : null}
      </div>
      {board?.news ? (
        <section className={s.strip} aria-label="Novedades">
          <p>
            {board.news.helpers.length ? (
              <b>
                {joinNames(board.news.helpers.map(firstName))} te {board.news.helpers.length === 1 ? "da" : "dan"} una mano.{" "}
              </b>
            ) : null}
            {newsText(board.news)}
          </p>
          <div className={s.do}>
            <button type="button" className={btn} disabled={busy} onClick={() => void readHands(board.news!)}>
              {board.news.helpNoteId === null ? "Listo" : board.news.helpers.length === 1 ? "Leer el papelito" : "Leer los papelitos"}
            </button>
          </div>
        </section>
      ) : null}
      {board?.offer ? (
        <section className={s.strip} aria-label="Para compartir">
          {photo ? (
            <span className={s.mini}>
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already shrunk and behind the session */}
              <img src={photo} alt="" />
            </span>
          ) : null}
          <p>
            <b>{board.offer.text.replace(/^Conseguí/, "Conseguiste").replace(/^Me llegó/, "Te llegó")}.</b> ¿La pegamos en el corcho? El nombre de la empresa no se muestra.
          </p>
          <div className={s.do}>
            <button type="button" className={btn} disabled={busy} onClick={() => void pin(() => pinOffer(board.offer!.key, pages))}>
              Pegarla
            </button>
            <button type="button" className={`${btn} border-transparent!`} disabled={busy} onClick={() => void run(() => skipOffer(board.offer!.key, pages))}>
              Ahora no
            </button>
          </div>
        </section>
      ) : null}
      {board ? (
        <BoardNotes
          notes={[...posters.slice(at, at + 1), ...board.notes]}
          list={list}
          actions={actions}
          fresh={fresh}
          leaving={leaving}
          held={heldNote ? held : null}
          pile={{
            behind: posters.length - 1,
            next:
              posters.length > 1 && following ? (
                <button type="button" data-next className={s.more} onClick={nextPoster}>
                  Ver el cartel de {firstName(following.author.name)} ({at + 1} de {posters.length})
                </button>
              ) : null,
          }}
          empty={
            <div className={s.blank}>
              <div className={s.paper}>
                <span className={s.pin} style={{ "--p": "#e8452f" } as React.CSSProperties} aria-hidden="true" />
                <h3>El corcho está vacío</h3>
                <p>Pegá la primera: algo que te salió bien, un dato o algo con lo que necesites una mano.</p>
                <button type="button" className={s.act} onClick={() => (board.me.published ? setDesk("note") : onEditProfile())}>
                  {board.me.published ? "Pegar la primera" : "Armar mi perfil"}
                </button>
              </div>
            </div>
          }
          after={
            board.more ? (
              <div className={s.older}>
                <button
                  type="button"
                  className={`${s.act} ${s.ink}`}
                  disabled={busy}
                  onClick={async () => {
                    if (await run(() => loadBoard(pages + 1))) setPages(pages + 1);
                  }}
                >
                  Ver más notas
                </button>
              </div>
            ) : null
          }
        />
      ) : error ? null : (
        <p className="text-muted">Cargando…</p>
      )}
      {heldNote ? (
        <HeldNote
          key={heldNote.id}
          note={heldNote}
          board={list}
          helping={helping}
          actions={actions}
          onClosed={() => {
            const id = heldNote.id;
            setHeld(null);
            setHelping(false);
            keepFocus(id);
          }}
        />
      ) : null}
      {desk && me?.face ? (
        <WriteDesk
          me={{ ...me, face: me.face }}
          poster={desk === "poster"}
          replaces={posters.some((n) => n.mine)}
          busy={busy}
          error={error}
          onPin={(draft) => void pin(() => pinNote(draft, pages))}
          onClose={() => {
            setDesk(null);
            setError(null);
          }}
        />
      ) : null}
    </div>
  );
}
