import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BrandMark } from "@/shared/ui/brand-mark";
import { ANSWER_MAX, splitLinks, type Face, type NoteAnswer, type NoteView } from "../../domain/board";
import { contactLink, firstName, peopleText, whenText } from "./board-copy";
import s from "./board.module.css";
import { handOf } from "./fonts";
import { isCalm, unfold } from "./motion";

/** What someone can do with a paper. The board decides what each thing changes. */
export interface PaperActions {
  canTakePart: boolean;
  /** The reader's own profile, whose hand writes here; null without one. */
  meId: number | null;
  busy: boolean;
  onPerson: (id: number) => void;
  onHold: (note: NoteView) => void;
  /** Cheers, joins, or sends the words of an answer. */
  onAnswer: (note: NoteView, text?: string) => void;
  onWithdraw: (note: NoteView) => void;
  onHelp: (note: NoteView) => void;
  onStopHelping: () => void;
  onRemove: (note: NoteView) => void;
  onSolve: (note: NoteView) => void;
  onRemoveAnswer: (note: NoteView, answer: NoteAnswer) => void;
}

export interface PaperProps {
  note: NoteView;
  actions: PaperActions;
  /** In the hand: everyone is on it, on the part that was folded behind. */
  inHand?: boolean;
  /** Writing the private line to who asked for help. */
  helping?: boolean;
  /** The other posters waiting behind this one, and the way to the next. */
  pile?: { behind: number; next: ReactNode };
}

const SHOWN = 4;
const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
export const handStyle = (who: Pick<Face, "id">) => ({ "--h": handOf(who.id) }) as CSSProperties;

export function Portrait({ who, className }: { who: Face; className?: string }) {
  if (who.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- served by our own route, already shrunk and behind the session
    return <img src={who.photo} alt="" className={className} />;
  }
  return who.host ? <BrandMark className={s.frog} /> : null;
}

function By({ who, onPerson, picture = true }: { who: Face; onPerson: PaperActions["onPerson"]; picture?: boolean }) {
  return (
    <button type="button" className={s.by} onClick={() => onPerson(who.id)}>
      {picture ? <Portrait who={who} /> : null}
      <span>
        <b>{who.name}</b>
        <span>{who.what}</span>
      </span>
    </button>
  );
}

export function Linked({ text }: { text: string }) {
  return splitLinks(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer nofollow">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}

/** The part of the paper that was folded behind. */
function Flap({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const flap = ref.current;
    if (!flap || isCalm()) return;
    // While the paper is still coming to the hand, it waits for it.
    const runs = unfold(flap, flap.closest("[data-coming]") ? 640 : 0);
    return () => runs.forEach((run) => run.cancel());
  }, []);
  return (
    <div ref={ref} data-flap className={`${s.flap} ${className ?? s.paper}`}>
      {children}
    </div>
  );
}

function Names({ answers, onPerson }: { answers: NoteAnswer[]; onPerson: PaperActions["onPerson"] }) {
  return (
    <ul className={s.who}>
      {answers.map(({ who }) => (
        <li key={who.id}>
          <button type="button" onClick={() => onPerson(who.id)}>
            {who.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Something that cannot be undone asks once, in its own place. */
function Sure({ question, yes, no, label, busy, onYes, children, className }: { question: string; yes: string; no: string; label: string; busy: boolean; onYes: () => void; children: ReactNode; className?: string }) {
  const [asking, setAsking] = useState(false);
  const back = useRef(false);
  if (!asking) {
    return (
      <button
        type="button"
        className={className}
        aria-label={label}
        title={yes}
        ref={(el) => {
          if (el && back.current) el.focus({ preventScroll: true });
          back.current = false;
        }}
        onClick={() => setAsking(true)}
      >
        {children}
      </button>
    );
  }
  return (
    <div className={s.sure}>
      <span>{question}</span>
      <button type="button" className={`${s.act} ${s.red}`} disabled={busy} autoFocus onClick={onYes}>
        {yes}
      </button>
      <button
        type="button"
        className={s.act}
        onClick={() => {
          back.current = true;
          setAsking(false);
        }}
      >
        {no}
      </button>
    </div>
  );
}

function Foot({ note, actions, children }: { note: NoteView; actions: PaperActions; children?: ReactNode }) {
  if (!children && !note.canRemove) return null;
  return (
    <div className={s.foot}>
      <span className={s.does}>{children}</span>
      {note.canRemove ? (
        <Sure
          question="¿La despegás?"
          yes="Despegar"
          no="Dejarla"
          label={`Despegar la nota de ${note.author.name}`}
          busy={actions.busy}
          onYes={() => actions.onRemove(note)}
          className={s.off}
        >
          <svg {...icon}>
            <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
          </svg>
        </Sure>
      ) : null}
    </div>
  );
}

/** The number is the way to pick the paper up and see who; held, it is only text. */
function Count({ note, inHand, text, onHold }: { note: NoteView; inHand?: boolean; text: string; onHold: PaperActions["onHold"] }) {
  if (!note.answers.length) return null;
  return inHand ? (
    <span>{text}</span>
  ) : (
    <button type="button" data-hold className={`${s.more} ${s.dark}`} onClick={() => onHold(note)}>
      {text}
    </button>
  );
}

/** What the reader just did here, as opposed to what was already on the paper: only that one moves. */
function useJustDone(done: boolean): boolean {
  const [before] = useState(done);
  return done && !before;
}

function Stickers({ total, justDone }: { total: number; justDone: boolean }) {
  if (!total) return null;
  const last = Math.min(total, 4) - 1;
  return (
    <span className={s.stick} aria-hidden="true">
      {[-14, 9, -5, 16].slice(0, total).map((t, i) => (
        <span key={t} className={justDone && i === last ? s.slapped : undefined} style={{ "--t": `${t}deg` } as CSSProperties}>
          <BrandMark />
        </span>
      ))}
    </span>
  );
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many.replace("#", String(n)));

function Achievement({ note, actions, inHand }: PaperProps) {
  const justDone = useJustDone(note.answered);
  const total = note.answers.length;
  const foot = (
    <Foot note={note} actions={actions}>
      {note.mine || !actions.canTakePart ? null : (
        <button
          type="button"
          className={s.act}
          aria-pressed={note.answered}
          disabled={actions.busy}
          onClick={() => (note.answered ? actions.onWithdraw(note) : actions.onAnswer(note))}
        >
          {note.answered ? "Festejado" : "Festejar"}
        </button>
      )}
      <Count note={note} inHand={inHand} text={plural(total, "1 festejo", "# festejos")} onHold={actions.onHold} />
    </Foot>
  );
  const words = (
    <p className={s.hand}>
      <Linked text={note.text} />
    </p>
  );
  return (
    <>
      {note.author.photo ? (
        <div data-sheet className={`${s.paper} ${s.print}`}>
          <span className={s.shot}>
            <Portrait who={note.author} />
            <Stickers total={total} justDone={justDone} />
          </span>
          {words}
          <By who={note.author} onPerson={actions.onPerson} picture={false} />
          {foot}
        </div>
      ) : (
        <div data-sheet className={`${s.paper} ${s.sheet}`}>
          {words}
          <Stickers total={total} justDone={justDone} />
          <By who={note.author} onPerson={actions.onPerson} />
          {foot}
        </div>
      )}
      {inHand && total ? (
        <Flap>
          <Names answers={note.answers} onPerson={actions.onPerson} />
        </Flap>
      ) : null}
    </>
  );
}

function Tip({ note, actions, inHand }: PaperProps) {
  const total = note.answers.length;
  return (
    <>
      <div data-sheet className={`${s.paper} ${s.card}`}>
        <p className={s.txt}>
          <Linked text={note.text} />
        </p>
        <By who={note.author} onPerson={actions.onPerson} />
        <Foot note={note} actions={actions}>
          {note.mine || !actions.canTakePart ? null : (
            <button
              type="button"
              className={s.act}
              aria-pressed={note.answered}
              disabled={actions.busy}
              onClick={() => (note.answered ? actions.onWithdraw(note) : actions.onAnswer(note))}
            >
              Me sirvió
            </button>
          )}
          <Count note={note} inHand={inHand} text={plural(total, "Le sirvió a 1", "Les sirvió a #")} onHold={actions.onHold} />
        </Foot>
      </div>
      {inHand && total ? (
        <Flap>
          <Names answers={note.answers} onPerson={actions.onPerson} />
        </Flap>
      ) : null}
    </>
  );
}

const TEAR_ORDER = [1, 4, 2, 5, 0, 3];

export function Strips({ gone }: { gone: number }) {
  return TEAR_ORDER.map((_, i) => {
    const turn = TEAR_ORDER.indexOf(i);
    return (
      <i key={i} className={turn < gone ? s.gone : turn === gone ? s.next : undefined}>
        Te doy una mano
      </i>
    );
  });
}

function Contact({ contact }: { contact: string }) {
  const { href, label } = contactLink(contact);
  return (
    <a className={s.act} href={href} target="_blank" rel="noopener noreferrer nofollow">
      {label}
    </a>
  );
}

function GiveForm({ note, actions }: PaperProps) {
  const [text, setText] = useState("");
  const who = firstName(note.author.name);
  return (
    <form
      className={s.give}
      style={handStyle({ id: actions.meId ?? 0 })}
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) actions.onAnswer(note, text);
      }}
    >
      <label htmlFor="give-text">
        <b>Escribile a {who} cómo le darías una mano</b>
      </label>
      <textarea
        id="give-text"
        data-autofocus
        className={s.hand}
        rows={2}
        maxLength={ANSWER_MAX}
        placeholder="A mí me pasó y lo resolví así..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p>Lo que escribas lo lee solo {who}. En el corcho aparece tu nombre.</p>
      <div className={s.foot}>
        <span className={s.does}>
          <button type="submit" className={`${s.act} ${s.ink}`} disabled={actions.busy || !text.trim()}>
            Darle el papelito
          </button>
          <button type="button" className={s.act} onClick={actions.onStopHelping}>
            Cancelar
          </button>
        </span>
      </div>
    </form>
  );
}

function Help(props: PaperProps) {
  const { note, actions, inHand, helping } = props;
  const who = firstName(note.author.name);
  const total = note.answers.length;
  const own = note.answers.find((a) => a.who.mine);
  const asking = Boolean(inHand && helping && !note.answered);
  const open = !note.mine && !note.answered && actions.canTakePart && !asking;
  const helped = total === 1 && note.answered ? "Le das una mano vos." : `${total === 1 ? "Le da" : "Le dan"} una mano ${peopleText(note.answers)}.`;
  const flap = !inHand ? null : note.mine && total ? (
    <Flap key="received">
      {note.answers.map(({ who: helper, text }) => (
        <div key={helper.id} className={s.got}>
          <p className={s.hand} style={handStyle(helper)}>
            {text}
          </p>
          <By who={helper} onPerson={actions.onPerson} />
          {helper.linkedin ? <Contact contact={helper.linkedin} /> : <p>{firstName(helper.name)} ya tiene tu contacto para escribirte.</p>}
        </div>
      ))}
    </Flap>
  ) : own ? (
    <Flap key="sent">
      <div className={s.sent}>
        <p>
          <b>{who} recibió tu papelito.</b> Lo lee al entrar al corcho.
        </p>
        <p className={s.hand} style={handStyle(own.who)}>
          {own.text}
        </p>
        {note.contact ? <Contact contact={note.contact} /> : null}
      </div>
    </Flap>
  ) : asking ? (
    <Flap key="give">
      <GiveForm {...props} />
    </Flap>
  ) : null;
  return (
    <>
      <div data-sheet className={`${s.paper} ${s.notice}`}>
        <h3>
          <Linked text={note.text} />
        </h3>
        <By who={note.author} onPerson={actions.onPerson} />
        {total && !note.mine ? <p className={s.helped}>{helped}</p> : null}
        {total && note.mine ? (
          <Count note={note} inHand={inHand} text={`${peopleText(note.answers)} te ${total === 1 ? "da" : "dan"} una mano`} onHold={actions.onHold} />
        ) : null}
        <Foot note={note} actions={actions}>
          {note.mine ? (
            <button type="button" className={s.act} disabled={actions.busy} onClick={() => actions.onSolve(note)}>
              Ya lo resolví
            </button>
          ) : note.answered ? (
            <button type="button" className={s.act} disabled={actions.busy} onClick={() => actions.onWithdraw(note)}>
              Devolver el papelito
            </button>
          ) : null}
        </Foot>
      </div>
      {flap ? null : open ? (
        <button type="button" className={s.strips} aria-label={`Darle una mano a ${note.author.name}`} onClick={() => actions.onHelp(note)}>
          <Strips gone={Math.min(total, 6)} />
        </button>
      ) : (
        <div className={s.strips} aria-hidden="true">
          <Strips gone={Math.min(total, 6)} />
        </div>
      )}
      {flap}
    </>
  );
}

function Signature({ who, onPerson }: { who: Face; onPerson: PaperActions["onPerson"] }) {
  return (
    <li className={s.hand} style={handStyle(who)}>
      <button type="button" onClick={() => onPerson(who.id)}>
        {who.name}
      </button>
    </li>
  );
}

function Plan({ note, actions, inHand }: PaperProps) {
  const rest = note.answers.slice(SHOWN);
  return (
    <>
      <div data-sheet className={`${s.paper} ${s.join}`}>
        <h3>
          <Linked text={note.text} />
        </h3>
        {note.happensAt ? <p className={s.when}>{whenText(note.happensAt)}</p> : null}
        <By who={note.author} onPerson={actions.onPerson} />
        {note.answered || !actions.canTakePart ? null : (
          <button type="button" className={`${s.act} ${s.sign}`} disabled={actions.busy} onClick={() => actions.onAnswer(note)}>
            <svg {...icon}>
              <path d="m4 20 1-5L16 4l4 4L9 19l-5 1Z" />
            </svg>
            Anotarme
          </button>
        )}
        <ol aria-label="Quiénes van">
          {note.answers.slice(0, SHOWN).map(({ who }) => (
            <Signature key={who.id} who={who} onPerson={actions.onPerson} />
          ))}
        </ol>
        {rest.length && !inHand ? <Count note={note} text={`Ver a los ${note.answers.length} anotados`} onHold={actions.onHold} /> : null}
        <Foot note={note} actions={actions}>
          {note.answered && !note.mine ? (
            <button type="button" className={s.act} disabled={actions.busy} onClick={() => actions.onWithdraw(note)}>
              Borrarme
            </button>
          ) : null}
        </Foot>
      </div>
      {inHand && rest.length ? (
        <Flap className={`${s.paper} ${s.join}`}>
          <ol aria-label="También van">
            {rest.map(({ who }) => (
              <Signature key={who.id} who={who} onPerson={actions.onPerson} />
            ))}
          </ol>
        </Flap>
      ) : null}
    </>
  );
}

const SLIP_TILT = [-1.2, 1.4, -0.6, 1.1, -1.5, 0.8];

function Slip({ note, answer, index, actions, justDone = false }: { note: NoteView; answer: NoteAnswer; index: number; actions: PaperActions; justDone?: boolean }) {
  const { who, text } = answer;
  const canRemove = !note.join && (who.mine || note.canRemove);
  return (
    <li className={`${s.slip} ${justDone && who.mine ? s.stuck : ""}`} style={{ "--r": `${SLIP_TILT[index % 6]}deg`, ...handStyle(who) } as CSSProperties}>
      {note.join ? null : <p className={s.hand}>{text}</p>}
      <div className={s.signed}>
        <button type="button" className={note.join ? s.hand : undefined} onClick={() => actions.onPerson(who.id)}>
          {who.name}
        </button>
        {canRemove ? (
          <Sure
            question="¿La quitás?"
            yes="Quitar"
            no="Dejarla"
            label={who.mine ? "Quitar mi respuesta" : `Quitar la respuesta de ${who.name}`}
            busy={actions.busy}
            onYes={() => (who.mine ? actions.onWithdraw(note) : actions.onRemoveAnswer(note, answer))}
          >
            Quitar
          </Sure>
        ) : null}
      </div>
    </li>
  );
}

function AnswerSlip({ note, actions, onCancel }: { note: NoteView; actions: PaperActions; onCancel: () => void }) {
  const [text, setText] = useState("");
  const label = `Contestale a ${firstName(note.author.name)}`;
  return (
    <li className={s.slip} style={{ "--r": "0deg", ...handStyle({ id: actions.meId ?? 0 }) } as CSSProperties}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) actions.onAnswer(note, text);
        }}
      >
        <textarea autoFocus rows={2} maxLength={ANSWER_MAX} aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} />
        <div className={s.foot}>
          <span className={s.does}>
            <button type="submit" className={`${s.act} ${s.go}`} disabled={actions.busy || !text.trim()}>
              Pegar
            </button>
            <button type="button" className={s.act} onClick={onCancel}>
              Cancelar
            </button>
          </span>
        </div>
      </form>
    </li>
  );
}

function Poster({ note, actions, inHand, pile }: PaperProps) {
  const [writing, setWriting] = useState(false);
  const justDone = useJustDone(note.answered);
  const who = firstName(note.author.name);
  const total = note.answers.length;
  const rest = note.answers.slice(SHOWN);
  const slips = `${s.slips} ${note.join ? s.names : ""}`;
  const open = writing && !note.answered;
  const canAnswer = !note.mine && !note.answered && actions.canTakePart && !open;
  return (
    <>
      {inHand ? null : Array.from({ length: Math.min(pile?.behind ?? 0, 2) }, (_, i) => <span key={i} data-behind className={s.behind} style={{ "--b": `${[1.5, -1.2][i]}deg` } as CSSProperties} aria-hidden="true" />)}
      <div data-sheet className={`${s.poster} ${s.wide}`}>
        <div>
          <h3>
            <Linked text={note.text} />
          </h3>
          {note.hint ? (
            <p className={s.hint}>
              <Linked text={note.hint} />
            </p>
          ) : null}
          {note.happensAt ? (
            <p className={s.hint}>
              <b>{whenText(note.happensAt)}</b>
            </p>
          ) : null}
          {canAnswer ? (
            <button type="button" className={s.act} disabled={actions.busy} onClick={() => (note.join ? actions.onAnswer(note) : setWriting(true))}>
              {note.join ? "Me sumo" : `Contestarle a ${who}`}
            </button>
          ) : note.join && note.answered && !note.mine ? (
            <button type="button" className={s.act} disabled={actions.busy} onClick={() => actions.onWithdraw(note)}>
              Ya no puedo ir
            </button>
          ) : null}
          <By who={note.author} onPerson={actions.onPerson} />
          <Foot note={note} actions={actions} />
          {inHand ? null : pile?.next}
        </div>
        <ul className={slips} aria-label={note.join ? "Quiénes se suman" : "Respuestas"}>
          {open ? <AnswerSlip note={note} actions={actions} onCancel={() => setWriting(false)} /> : null}
          {note.answers.slice(0, SHOWN).map((answer, i) => (
            <Slip key={answer.who.id} note={note} answer={answer} index={i} actions={actions} justDone={justDone} />
          ))}
          {rest.length && !inHand ? (
            <li>
              <button type="button" data-hold className={s.more} onClick={() => actions.onHold(note)}>
                {note.join ? `Ver a los ${total} que se suman` : `Ver las ${total} respuestas`}
              </button>
            </li>
          ) : null}
        </ul>
      </div>
      {inHand && rest.length ? (
        <Flap className={s.poster}>
          <ul className={slips} aria-label="Más respuestas">
            {rest.map((answer, i) => (
              <Slip key={answer.who.id} note={note} answer={answer} index={i} actions={actions} />
            ))}
          </ul>
        </Flap>
      ) : null}
    </>
  );
}

const PAPER = { logro: Achievement, ayuda: Help, dato: Tip, plan: Plan, cartel: Poster };

/** A note as the paper it is written on: each kind has its own, and its own way to answer. */
export function NotePaper(props: PaperProps) {
  const Paper = PAPER[props.note.kind];
  return <Paper {...props} />;
}
