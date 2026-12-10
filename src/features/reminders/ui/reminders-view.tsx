"use client";

import { useState, type CSSProperties } from "react";
import { ECOLOR } from "@/features/applications/domain/applications";
import { Button, Card } from "@/shared/ui/primitives";
import { input } from "@/shared/ui/styles";
import type { HelpTopic } from "@/features/follow-up/domain/help";
import { answersFor, type GiveBack } from "../domain/answers";
import type { Reminder } from "../domain/rules";
import { contextFor, questionFor } from "./reminder-copy";

/** An answered reminder, kept in place while it hands something back. */
export interface HandledReminder {
  key: string;
  reminder: Reminder;
  /** What the answer changed, in one sentence; shown when there is nothing to hand back. */
  done: string;
  giveBack: GiveBack | null;
  /** A help request that did not reach the mentor. */
  helpFailed?: boolean;
}

export interface RemindersViewProps {
  /** Closed, the card is one bar: the count and the most urgent question. */
  open: boolean;
  onToggleOpen: () => void;
  /** The most urgent question, shown in the closed bar. */
  next: Reminder | null;
  pending: Reminder[];
  /** Pending reminders beyond the visible ones. */
  hiddenCount: number;
  expanded: boolean;
  handled: HandledReminder[];
  onAnswer: (reminder: Reminder, answerId: string) => void;
  onToggleAll: () => void;
  onCopy: (text: string) => Promise<boolean>;
  /** `askHelp` also sends the note to the mentor as a request for help. */
  onSaveNote: (handled: HandledReminder, note: string, askHelp: boolean) => void;
  onDismiss: (key: string) => void;
}

const toneStyle = (estado: string): CSSProperties => {
  const tone = ECOLOR[estado as keyof typeof ECOLOR] ?? "neutral";
  return { "--c": `var(--${tone === "neutral" ? "muted" : tone})` } as CSSProperties;
};

function StatusDot({ estado }: { estado: string }) {
  return (
    <span
      aria-hidden="true"
      className="mt-2 size-2.5 shrink-0 rounded-full bg-[var(--c)] ring-4 ring-[color-mix(in_srgb,var(--c)_18%,transparent)]"
      style={toneStyle(estado)}
    />
  );
}

function Question({ reminder, onAnswer }: { reminder: Reminder; onAnswer: RemindersViewProps["onAnswer"] }) {
  return (
    <li className="flex gap-3 py-4 first:pt-1 last:pb-1">
      <StatusDot estado={reminder.estado} />
      <div className="min-w-0 flex-1">
        <h5 className="font-display text-body font-bold text-ink">{questionFor(reminder)}</h5>
        <p className="mt-0.5 text-small text-muted">{contextFor(reminder)}</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {answersFor(reminder.kind).map((a) => (
            <Button
              key={a.id}
              size="sm"
              variant={a.primary ? "primary" : "secondary"}
              className="w-full sm:w-auto"
              onClick={() => onAnswer(reminder, a.id)}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </div>
    </li>
  );
}

function MessageBack({ text, onCopy, onDone }: { text: string; onCopy: RemindersViewProps["onCopy"]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <p className="text-small font-semibold text-ink">Te dejamos el mensaje listo para mandar:</p>
      <p className="mt-2 whitespace-pre-wrap rounded-control border border-line bg-soft p-3 text-small text-ink">{text}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button
          size="sm"
          variant="primary"
          className="w-full sm:w-auto"
          onClick={() => void onCopy(text).then((ok) => setCopied(ok))}
        >
          {copied ? "¡Copiado!" : "Copiar mensaje"}
        </Button>
        <Button size="sm" variant="ghost" className="w-full sm:w-auto" onClick={onDone}>
          Listo
        </Button>
      </div>
    </>
  );
}

function NoteBack({ onSave, onSkip }: { onSave: (note: string, askHelp: boolean) => void; onSkip: () => void }) {
  const [note, setNote] = useState("");
  return (
    <>
      <label className="block text-small font-semibold text-ink">
        ¿Qué pasó? Tu mentor lo va a ver en la entrevista.
        <textarea
          className={`${input} mt-2 min-h-20 font-normal`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ej.: me trabé con una pregunta de SQL"
        />
      </label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button size="sm" variant="primary" className="w-full sm:w-auto" disabled={!note.trim()} onClick={() => onSave(note.trim(), false)}>
          Guardar nota
        </Button>
        <Button size="sm" variant="secondary" className="w-full sm:w-auto" onClick={() => onSave(note.trim(), true)}>
          Guardar y pedir ayuda
        </Button>
        <Button size="sm" variant="ghost" className="w-full sm:w-auto" onClick={onSkip}>
          Ahora no
        </Button>
      </div>
    </>
  );
}

/** What the mentor will help with, to finish "Te va a escribir para ayudarte con…". */
const HELP_WITH: Record<HelpTopic, string> = {
  test: "la prueba técnica",
  offer: "la negociación",
  interview: "la próxima entrevista",
};

function HelpBack({ topic, failed, onDone }: { topic: HelpTopic; failed: boolean; onDone: () => void }) {
  return (
    <>
      {failed ? (
        <p className="text-small text-ink" role="status">
          No pudimos avisarle a tu mentor. Escribile directamente, así te ayuda con {HELP_WITH[topic]}.
        </p>
      ) : (
        <>
          <p className="font-display text-body font-bold text-ink" role="status">
            Le avisamos a tu mentor.
          </p>
          <p className="mt-0.5 text-small text-muted">Te va a escribir para ayudarte con {HELP_WITH[topic]}.</p>
        </>
      )}
      <Button size="sm" variant="ghost" className="mt-3 w-full sm:w-auto" onClick={onDone}>
        Listo
      </Button>
    </>
  );
}

function Handled({ item, onCopy, onSaveNote, onDismiss }: { item: HandledReminder } & Pick<RemindersViewProps, "onCopy" | "onSaveNote" | "onDismiss">) {
  const { giveBack, reminder } = item;
  const dismiss = () => onDismiss(item.key);
  return (
    <li className="reminder-handled flex gap-3 py-4 first:pt-1 last:pb-1">
      <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ok/15 text-caption font-bold text-ok">
        ✓
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-caption font-semibold uppercase tracking-[0.06em] text-muted">
          {[reminder.empresa.trim(), reminder.puesto.trim()].filter(Boolean).join(" · ") || "Postulación"}
        </p>
        {giveBack === null ? (
          <p className="text-small text-ink" role="status">
            {item.done}
          </p>
        ) : giveBack.kind === "message" ? (
          <MessageBack text={giveBack.text} onCopy={onCopy} onDone={dismiss} />
        ) : giveBack.kind === "note" ? (
          <NoteBack onSave={(note, askHelp) => onSaveNote(item, note, askHelp)} onSkip={dismiss} />
        ) : giveBack.kind === "help" ? (
          <HelpBack topic={giveBack.topic} failed={item.helpFailed ?? false} onDone={dismiss} />
        ) : (
          <>
            <p className="font-display text-body font-bold text-ink">
              ¡Felicitaciones! Conseguiste la oferta de {giveBack.empresa || reminder.puesto || "tu búsqueda"}.
            </p>
            <p className="mt-0.5 text-small text-muted">Todo lo que cargaste te trajo hasta acá. Contáselo a tu mentor.</p>
            <Button size="sm" variant="ghost" className="mt-3 w-full sm:w-auto" onClick={dismiss}>
              Listo
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** "Pendientes": questions about the member's applications, answered with one tap, at the top of Resumen. */
export function RemindersView({ open, onToggleOpen, next, pending, hiddenCount, expanded, handled, onAnswer, onToggleAll, onCopy, onSaveNote, onDismiss }: RemindersViewProps) {
  if (!pending.length && !handled.length) {
    return (
      <p className="mb-6 flex items-center gap-2 text-small text-muted">
        <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-ok/15 text-caption font-bold text-ok">
          ✓
        </span>
        Estás al día con tus postulaciones.
      </p>
    );
  }
  const total = pending.length + hiddenCount;
  return (
    <Card level="standard" className="mb-8 !p-0" role="region" aria-labelledby="reminders-title">
      <h4 id="reminders-title" className="sr-only">
        Pendientes
      </h4>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
        <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-accent/15 px-3 py-1 text-small font-semibold text-accent sm:self-auto">
          <span aria-hidden="true" className="reminders-dot size-2 rounded-full bg-accent" />
          {total ? `${total} ${total === 1 ? "pendiente" : "pendientes"}` : "Listo por ahora"}
        </span>
        <p className="min-w-0 flex-1 truncate text-body font-semibold text-ink">
          {open || !next ? (
            <span className="font-normal text-muted">Respondé con un toque y tu tablero queda al día.</span>
          ) : (
            questionFor(next)
          )}
        </p>
        <Button
          size="sm"
          variant={open ? "ghost" : "primary"}
          className="w-full shrink-0 sm:w-auto"
          aria-expanded={open}
          aria-controls="reminders-list"
          onClick={onToggleOpen}
        >
          {open ? "Cerrar" : "Responder"}
        </Button>
      </div>
      {open ? (
        <div id="reminders-list" className="border-t border-line px-4 pb-4 pt-3 sm:px-5">
          <ul className="divide-y divide-line">
            {handled.map((item) => (
              <Handled key={item.key} item={item} onCopy={onCopy} onSaveNote={onSaveNote} onDismiss={onDismiss} />
            ))}
            {pending.map((r) => (
              <Question key={`${r.appId}:${r.kind}`} reminder={r} onAnswer={onAnswer} />
            ))}
          </ul>
          {hiddenCount > 0 || expanded ? (
            <button
              type="button"
              className="mt-2 cursor-pointer rounded-control text-small font-semibold text-accent underline-offset-4 hover:underline"
              onClick={onToggleAll}
            >
              {expanded ? "Ver menos" : `Ver todas (${total})`}
            </button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
