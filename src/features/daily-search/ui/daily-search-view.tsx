"use client";

import { useState, type FormEvent } from "react";
import type { Platform } from "@/features/state/domain/types";
import { MESES } from "@/shared/lib/dates";
import { Bar, Chip, PageHead } from "@/shared/ui/primitives";
import { btn, btnDanger, btnGhost, btnPrimary, btnSmall, input, panel, row } from "@/shared/ui/styles";
import { leadingBlanks, weekdayIndex, type MonthView } from "../domain/daily-search";

export interface DailySearchViewProps {
  month: string;
  view: MonthView;
  /** Selected day of the month. */
  day: number;
  /** Consecutive days with a review, ending today. */
  streak: number;
  editId: string | null;
  deleteId: string | null;
  /** Toggles a platform on the selected day. */
  onToggle: (platformId: string) => void;
  /** Checks every platform on the selected day. */
  onMarkAll: () => void;
  onSelectDay: (day: number) => void;
  onBackToToday: () => void;
  onShiftMonth: (delta: number) => void;
  onEdit: (id: string) => void;
  onAskDelete: (id: string) => void;
  onCancelRow: () => void;
  onSave: (id: string, name: string, url: string) => void;
  onDelete: (id: string) => void;
  /** Returns true when the page was added (the form then clears). */
  onAdd: (name: string, url: string) => boolean;
  onReset: () => void;
}

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
const WEEKDAY_HEADERS = ["L", "M", "M", "J", "V", "S", "D"] as const;

const hasLink = (p: Platform): boolean => Boolean(p.url) && p.url !== "#";

/** Background by share of platforms reviewed: 0 is empty, then four steps of accent. */
function intensity(count: number, total: number): string {
  if (count <= 0 || total <= 0) return "bg-soft text-muted";
  const ratio = count / total;
  if (ratio <= 0.25) return "bg-accent/25 text-ink";
  if (ratio <= 0.5) return "bg-accent/45 text-ink";
  if (ratio <= 0.75) return "bg-accent/70 text-white";
  return "bg-accent text-white";
}

type RowHandlers = Pick<DailySearchViewProps, "onEdit" | "onAskDelete" | "onCancelRow" | "onSave" | "onDelete">;

/** Inline form; mounted only while editing so it always starts from the saved values. */
function PlatformEditor({ platform: p, onSave, onCancelRow }: { platform: Platform } & Pick<RowHandlers, "onSave" | "onCancelRow">) {
  const [name, setName] = useState(p.name);
  const [url, setUrl] = useState(p.url === "#" ? "" : p.url);
  return (
    <div className="grid gap-1.5">
      <input className={input} aria-label="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={input} aria-label="Link" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      <div className={row}>
        <button type="button" className={`${btnPrimary} ${btnSmall}`} onClick={() => onSave(p.id, name, url)}>
          Guardar
        </button>
        <button type="button" className={`${btn} ${btnSmall}`} onClick={onCancelRow}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function PlatformItem({ platform: p, editing, deleting, ...h }: { platform: Platform; editing: boolean; deleting: boolean } & RowHandlers) {
  if (editing) return <PlatformEditor platform={p} onSave={h.onSave} onCancelRow={h.onCancelRow} />;
  if (deleting) {
    return (
      <div className="text-small">
        <b>¿Quitar {p.name}?</b>
        <div className={`${row} mt-1`}>
          <button type="button" className={`${btnDanger} ${btnSmall}`} onClick={() => h.onDelete(p.id)}>
            Sí, quitar
          </button>
          <button type="button" className={`${btn} ${btnSmall}`} onClick={h.onCancelRow}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0 truncate font-medium">{p.name}</span>
      <span className="flex shrink-0">
        <button type="button" className={`${btnGhost} ${btnSmall} min-h-10 min-w-10 px-1.5`} title="Editar" aria-label={`Editar ${p.name}`} onClick={() => h.onEdit(p.id)}>
          ✎
        </button>
        <button type="button" className={`${btnGhost} ${btnSmall} min-h-10 min-w-10 px-1.5`} title="Quitar página" aria-label={`Quitar ${p.name}`} onClick={() => h.onAskDelete(p.id)}>
          ×
        </button>
      </span>
    </div>
  );
}

function PlatformCard({ platform: p, on, disabled, onToggle }: { platform: Platform; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <li className="relative">
      <button
        type="button"
        aria-pressed={on}
        disabled={disabled}
        onClick={onToggle}
        className={`flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-card border py-2 pl-3 ${hasLink(p) ? "pr-[4.5rem]" : "pr-3"} text-left transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 ${
          on ? "border-ok bg-ok/10" : "border-line bg-surface hover:border-line-strong"
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-6 shrink-0 place-items-center rounded-full border text-small font-bold ${on ? "border-ok bg-ok text-white" : "border-line-strong text-transparent"}`}
        >
          ✓
        </span>
        <span className="min-w-0 break-words font-medium leading-tight">{p.name}</span>
      </button>
      {hasLink(p) ? (
        <a
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir ${p.name}`}
          className="absolute right-1 top-1/2 inline-flex min-h-10 -translate-y-1/2 items-center rounded-control px-2 text-caption font-medium text-accent no-underline hover:underline"
        >
          Abrir ↗
        </a>
      ) : null}
    </li>
  );
}

export function DailySearchView(p: DailySearchViewProps) {
  const [y, m] = p.month.split("-").map(Number);
  const { view } = p;
  const total = view.rows.length;
  const counts = view.counts;
  const blanks = leadingBlanks(p.month);
  const monthName = MESES[m - 1].toLowerCase();
  const isToday = view.isCurrent && p.day === view.today;
  const isFuture = (d: number): boolean => (view.isCurrent ? d > view.today : view.isFuture);
  const selectedFuture = isFuture(p.day);
  const done = counts[p.day - 1] ?? 0;
  const [editorOpen, setEditorOpen] = useState(false);
  const [pageName, setPageName] = useState("");
  const [pageUrl, setPageUrl] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (p.onAdd(pageName, pageUrl)) {
      setPageName("");
      setPageUrl("");
    }
  };

  const heading = isToday ? "Hoy" : `${WEEKDAYS[weekdayIndex(p.month, p.day)]} ${p.day}`;

  return (
    <>
      <PageHead title="Búsqueda diaria">
        Marcá las páginas que revisaste hoy y mirá cómo viene el mes. Incluye LinkedIn e Indeed junto a las de trabajo remoto.
      </PageHead>

      <div className="mb-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <section className={panel} aria-labelledby="ds-day">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {isToday ? null : <p className="app-label">Día elegido</p>}
            <h3 id="ds-day" className="font-display text-section font-bold">
              {heading}
              {isToday ? null : (
                <span className="font-normal text-muted">
                  {" "}
                  de {monthName}
                </span>
              )}
            </h3>
          </div>
          <div className={row}>
            {isToday ? null : (
              <button type="button" className={`${btn} ${btnSmall}`} onClick={p.onBackToToday}>
                Volver a hoy
              </button>
            )}
            <button type="button" className={`${btn} ${btnSmall}`} onClick={p.onMarkAll} disabled={selectedFuture || total === 0}>
              Marcar todas
            </button>
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="font-mono text-small tabular-nums">
              <b>{done}</b> de {total} {isToday ? "hoy" : "revisadas"}
            </p>
            <Bar pct={total ? (done / total) * 100 : 0} tone={done === total && total > 0 ? "ok" : "accent"} className="mt-1.5" />
          </div>
          <p className="text-small">
            <b>Racha: {p.streak} {p.streak === 1 ? "día" : "días"}</b>
            {p.streak === 0 ? <span className="text-muted"> · Revisá una página hoy para empezarla</span> : null}
          </p>
        </div>
        {selectedFuture ? <p className="mt-3 text-small text-muted">Este día todavía no llegó.</p> : null}
        <ul className="mt-4 grid list-none grid-cols-1 gap-2 p-0 min-[420px]:grid-cols-2 xl:grid-cols-3">
          {view.rows.map(({ platform, days }) => (
            <PlatformCard key={platform.id} platform={platform} on={days.includes(p.day)} disabled={selectedFuture} onToggle={() => p.onToggle(platform.id)} />
          ))}
        </ul>
      </section>

      <section className={`${panel} lg:sticky lg:top-20`} aria-labelledby="ds-month">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="app-label">El mes</p>
            <h3 id="ds-month" className="sr-only">
              Calendario de {monthName} {y}
            </h3>
            <Chip tone="info">{view.total} revisiones en el mes</Chip>
          </div>
          <div className={row}>
            <button type="button" className={`${btn} min-h-10 min-w-10`} aria-label="Mes anterior" onClick={() => p.onShiftMonth(-1)}>
              ←
            </button>
            <b className="min-w-[120px] text-center font-display">
              {MESES[m - 1]} {y}
            </b>
            <button type="button" className={`${btn} min-h-10 min-w-10`} aria-label="Mes siguiente" onClick={() => p.onShiftMonth(1)}>
              →
            </button>
          </div>
        </div>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-7 gap-1">
          {WEEKDAY_HEADERS.map((w, i) => (
            <span key={i} aria-hidden="true" className="app-label pb-0.5 text-center">
              {w}
            </span>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <span key={`b${i}`} aria-hidden="true" />
          ))}
          {counts.map((count, i) => {
            const d = i + 1;
            const selected = d === p.day;
            const today = view.isCurrent && d === view.today;
            return (
              <button
                key={d}
                type="button"
                disabled={isFuture(d)}
                aria-pressed={selected}
                aria-current={today ? "date" : undefined}
                aria-label={`${d} de ${monthName}: ${count} de ${total} revisadas`}
                onClick={() => p.onSelectDay(d)}
                className={`grid aspect-square min-h-10 cursor-pointer place-items-center text-xs rounded-control border font-mono text-small tabular-nums transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-40 ${intensity(count, total)} ${
                  selected ? "border-ink ring-2 ring-ink/30" : today ? "border-accent" : "border-transparent"
                } ${today ? "font-bold" : ""}`}
              >
                {d}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-caption text-muted" aria-hidden="true">
          Más color, más páginas revisadas ese día. Tocá un día para verlo o editarlo.
        </p>
      </section>
      </div>

      <section className={panel} aria-labelledby="ds-edit">
        <h3 id="ds-edit" className="text-base font-bold">
          <button
            type="button"
            aria-expanded={editorOpen}
            aria-controls="ds-edit-body"
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left font-bold text-ink"
            onClick={() => setEditorOpen((o) => !o)}
          >
            Editar mis páginas
            <span aria-hidden="true" className="text-muted">
              {editorOpen ? "−" : "+"}
            </span>
          </button>
        </h3>
        {editorOpen ? (
          <div id="ds-edit-body" className="mt-2">
            <p className="mb-2.5 text-small text-muted">Agregá las páginas que usás. Con ✎ editás el nombre o el link y con × la quitás de la lista.</p>
            <form className={row} onSubmit={submit}>
              <input
                className={`${input} min-w-0 flex-1 basis-40`}
                placeholder="Nombre de la página"
                aria-label="Nombre de la página"
                value={pageName}
                onChange={(e) => setPageName(e.target.value)}
                required
              />
              <input className={`${input} min-w-0 flex-1 basis-48`} placeholder="https://…" aria-label="Link" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} />
              <button type="submit" className={btnPrimary}>
                + Agregar página
              </button>
            </form>
            <ul className="mt-3 grid list-none gap-1 p-0">
              {view.rows.map(({ platform }) => (
                <li key={platform.id} className="rounded-control border border-line px-3 py-1">
                  <PlatformItem
                    platform={platform}
                    editing={p.editId === platform.id}
                    deleting={p.deleteId === platform.id}
                    onEdit={p.onEdit}
                    onAskDelete={p.onAskDelete}
                    onCancelRow={p.onCancelRow}
                    onSave={p.onSave}
                    onDelete={p.onDelete}
                  />
                </li>
              ))}
            </ul>
            <div className={`${row} mt-2.5`}>
              <button type="button" className={`${btn} ${btnSmall}`} onClick={p.onReset}>
                Restaurar las páginas iniciales
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
