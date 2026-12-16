"use client";

import { useState, type ReactNode } from "react";
import { parseD } from "@/shared/lib/dates";
import { btnCta, input } from "@/shared/ui/styles";
import { missingSkills, PREP, prepLeft } from "../domain/next-step";
import type { ApplicationDetailViewProps } from "./application-detail-view";

const quiet =
  "btn min-h-11 border-accent-ink/55 bg-transparent text-accent-ink hover:bg-accent-ink/15!";
const main = `${btnCta} min-h-11`;

const dayName = (d: string) =>
  parseD(d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");

function Step({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <>
      <h3 className="max-w-[18ch] break-words text-[1.625rem] font-extrabold leading-[1.12] tracking-[-0.02em] @xl:text-[1.875rem]">{title}</h3>
      <p className="mt-2.5 max-w-[44ch] text-[1.0625rem]">{lead}</p>
      {children}
    </>
  );
}

const Actions = ({ children }: { children: ReactNode }) => <div className="mt-auto flex flex-wrap gap-2 pt-6">{children}</div>;

function Action({ primary = false, onClick, children }: { primary?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={primary ? main : quiet} onClick={onClick}>
      {children}
    </button>
  );
}

/** One field and its save button. An empty answer is not sent. */
function Ask({
  label,
  hint,
  kind = "text",
  save,
  onSave,
  children,
}: {
  label: string;
  hint?: string;
  kind?: "text" | "date" | "area";
  save: string;
  onSave: (value: string) => void;
  children?: ReactNode;
}) {
  const [value, setValue] = useState("");
  const field = {
    className: `${input} mt-2 min-h-11 text-body font-normal text-ink`,
    required: true,
    value,
    placeholder: hint,
    onChange: (e: { target: { value: string } }) => setValue(e.target.value),
  };
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        const text = value.trim();
        if (!text) return;
        setValue("");
        onSave(text);
      }}
    >
      <label className="mt-5 block text-[1.0625rem] font-semibold">
        {label}
        {kind === "area" ? <textarea rows={3} {...field} /> : <input type={kind} {...field} />}
      </label>
      <Actions>
        <button type="submit" className={main}>
          {save}
        </button>
        {children}
      </Actions>
    </form>
  );
}

/** The big card: one request at a time, chosen by the stage (see `nextStep`). */
export function NextStepCard(p: ApplicationDetailViewProps) {
  return (
    <section
      aria-label="Qué hacer ahora"
      style={{ viewTransitionName: "app-next-step" }}
      className="next-step flex min-w-0 flex-col rounded-card bg-accent p-6 text-accent-ink @xl:col-span-2 @xl:p-7 @4xl:row-span-2"
    >
      <StepContent {...p} />
    </section>
  );
}

function StepContent(p: ApplicationDetailViewProps) {
  const { app: a, step, onStatus, onOpen, onLater } = p;
  const who = a.empresa.trim() || "la empresa";
  const openInterview = (interviewId: string) => onOpen({ id: "entrevistas", interviewId });

  switch (step.kind) {
    case "checkMatch":
      return (
        <Step title="Fijate si este puesto es para vos" lead="Pegá la descripción de la oferta y te decimos cuánto coincide con tu CV.">
          <Ask label="Descripción del puesto" hint="Pegala tal cual, sin ordenar nada" kind="area" save="Ver mi match" onSave={p.onJd}>
            <Action onClick={() => onStatus("Postulado")}>Ya me postulé</Action>
          </Ask>
        </Step>
      );
    case "apply": {
      const missing = missingSkills(a.match).slice(0, 2);
      const lead = !a.match
        ? "Cuando la mandes, tocá el botón y seguimos desde ahí."
        : missing.length
          ? `Tu CV coincide en un ${a.match.pct}%. Si manejás ${missing.join(" y ")}, sumalo antes de mandarlo.`
          : `Tu CV coincide en un ${a.match.pct}% y tenés las skills que piden.`;
      return (
        <Step title="¿Ya te postulaste?" lead={lead}>
          <Actions>
            <Action primary onClick={() => onStatus("Postulado")}>
              Sí, me postulé
            </Action>
            <Action onClick={() => onOpen({ id: "match" })}>Ver mi match</Action>
          </Actions>
        </Step>
      );
    }
    case "reply":
      return (
        <Step
          title={`¿Te respondieron de ${who}?`}
          lead={`${a.fecha ? `Te postulaste el ${dayName(a.fecha)}. ` : ""}Tocá una respuesta y la etapa se actualiza sola.`}
        >
          <Actions>
            <Action primary onClick={() => onStatus("Entrevista")}>
              Tengo entrevista
            </Action>
            <Action onClick={() => onStatus("En revisión")}>Me están evaluando</Action>
            <Action onClick={() => onStatus("Rechazado")}>Me rechazaron</Action>
            <Action onClick={onLater}>Nada todavía</Action>
          </Actions>
        </Step>
      );
    case "schedule":
      return (
        <Step title="¿Ya tenés fecha de entrevista?" lead="Guardala y te ayudamos a prepararte, una pregunta por vez.">
          <Ask label="Día de la entrevista" kind="date" save="Guardar fecha" onSave={p.onInterviewDate}>
            <Action onClick={onLater}>Todavía no</Action>
          </Ask>
        </Step>
      );
    case "when": {
      const another = (a.entrevistas ?? []).length > 0;
      return (
        <Step
          title={another ? "¿Tenés otra entrevista?" : "¿Cuándo es la entrevista?"}
          lead={another ? "Guardá la fecha, o contanos si avanzaste a otra etapa." : "Con la fecha te ayudamos a llegar con todo averiguado."}
        >
          <Ask label="Día de la entrevista" kind="date" save="Guardar fecha" onSave={p.onInterviewDate}>
            {another ? (
              <Action onClick={() => onStatus("Prueba técnica")}>Me pidieron una prueba</Action>
            ) : (
              <Action onClick={p.onNewInterview}>Ya la tuve</Action>
            )}
          </Ask>
        </Step>
      );
    }
    case "prepare": {
      const { question, interviewId } = step;
      const day = step.fecha === p.today ? "hoy" : `el ${dayName(step.fecha)}`;
      const done = <Action onClick={() => openInterview(interviewId)}>Ya la tuve</Action>;
      if (!question) {
        return (
          <Step title="Ya tenés todo averiguado" lead={`Tu entrevista es ${day}. Dale una última leída a tus notas.`}>
            <Actions>
              <Action primary onClick={() => onOpen({ id: "preparacion" })}>
                Repasar
              </Action>
              {done}
            </Actions>
          </Step>
        );
      }
      const known = PREP.length - prepLeft(a);
      return (
        <Step title={`Preparate para ${day}`} lead={`${known} de ${PREP.length} cosas averiguadas`}>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {PREP.map((q, i) => (
              <i key={q.key} className={`h-2 flex-1 rounded-full ${i < known ? "bg-lime" : "bg-accent-ink/25"}`} />
            ))}
          </div>
          <Ask label={question.label} hint={question.hint} save="Guardar y seguir" onSave={(text) => p.onPrep(question.key, text, true)}>
            {done}
          </Ask>
        </Step>
      );
    }
    case "howWasIt":
      return (
        <Step title={`¿Cómo te fue en la entrevista con ${who}?`} lead="Anotalo ahora que lo tenés fresco, una pregunta por vez.">
          <Actions>
            <Action primary onClick={() => openInterview(step.interviewId)}>
              Contar cómo me fue
            </Action>
            <Action onClick={() => onStatus("Prueba técnica")}>Me pidieron una prueba</Action>
            <Action onClick={() => onStatus("Rechazado")}>Me rechazaron</Action>
          </Actions>
        </Step>
      );
    case "test":
      return (
        <Step title="¿Ya entregaste la prueba?" lead="Si te trabaste, avisale a tu acompañante y lo ven juntos.">
          <Actions>
            <Action primary onClick={onLater}>
              Sí, la entregué
            </Action>
            <Action onClick={p.onHelp}>Necesito ayuda</Action>
          </Actions>
        </Step>
      );
    case "offer":
      return (
        <Step title="¡Te hicieron una oferta!" lead="¿Qué vas a hacer?">
          <Actions>
            <Action primary onClick={() => p.onDecided(true)}>
              La acepté
            </Action>
            <Action onClick={() => onOpen({ id: "notas" })}>Estoy negociando</Action>
            <Action onClick={() => p.onDecided(false)}>La rechacé</Action>
          </Actions>
        </Step>
      );
    case "decided":
      return <Step title="Ya tomaste tu decisión" lead="No te preguntamos más por esta postulación. Tus notas quedan guardadas acá." />;
    case "learn":
      return (
        <Step title="¿Qué te llevás de este proceso?" lead="Una línea alcanza. Te va a servir para la próxima.">
          <Ask label="Lo que aprendí" kind="area" save="Guardar" onSave={p.onLearned} />
        </Step>
      );
    case "writeAgain":
      return (
        <Step title="¿Les escribimos una vez más?" lead="Un mensaje corto a veces destraba una respuesta.">
          <Actions>
            <Action primary onClick={() => onOpen({ id: "contacto" })}>
              Ver contacto
            </Action>
            <Action onClick={() => onStatus("Postulado")}>Sigo esperando</Action>
          </Actions>
        </Step>
      );
  }
}
