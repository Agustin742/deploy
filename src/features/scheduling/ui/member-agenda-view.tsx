"use client";

import { useState } from "react";
import { pesos } from "@/features/payments/domain/plans";
import { Button, PageHead } from "@/shared/ui/primitives";
import { btnPrimary, smallMuted } from "@/shared/ui/styles";
import type { MemberRequest, MemberSession, MyBooking, PastSession, SlotView } from "../application/booking-types";
import { BOOKING_WINDOW_DAYS } from "../domain/slots";
import type { BookingActionError } from "../infrastructure/booking-actions";
import { BOOKING_ERROR_TEXT } from "./booking-copy";
import { dayHeading, dayKey, timeLabel, zoneLabel } from "./format";

export interface MemberAgendaViewProps {
  /** Null while loading or when loading failed. */
  booking: MyBooking | null;
  loading: boolean;
  /** The error of the last load or action. */
  error: BookingActionError | null;
  /** Day ("YYYY-MM-DD" in the member's zone) whose times are showing; null means the first day with room. */
  day: string | null;
  selected: string | null;
  busy: boolean;
  /** Back from Mercado Pago with the payment made, waiting for its notice. */
  confirmingPayment: boolean;
  timeZone: string;
  /** Server time, for "Hoy", "Mañana" and how long until the next session. */
  nowIso: string;
  onDay: (day: string) => void;
  onSelect: (start: string) => void;
  onConfirm: () => void;
  /** Asks for the chosen time, when there is one, and goes to Mercado Pago. */
  onPay: () => void;
  onCancel: (id: number) => void;
  onCancelRequest: (id: number) => void;
  onRetry: () => void;
}

const DAY_MS = 86_400_000;

const parts = (iso: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { ...options, timeZone }).format(new Date(iso)).replace(".", "");

/** "hoy", "mañana", "en 5 días": how far a session is, by calendar day in the member's zone. */
function untilLabel(iso: string, nowIso: string, timeZone: string): string {
  const days = Math.round((Date.parse(`${dayKey(iso, timeZone)}T00:00:00Z`) - Date.parse(`${dayKey(nowIso, timeZone)}T00:00:00Z`)) / DAY_MS);
  if (days <= 0) return "Hoy";
  if (days === 1) return "Mañana";
  return `En ${days} días`;
}

function groupByDay(slots: SlotView[], timeZone: string): { key: string; start: string; slots: SlotView[] }[] {
  const groups = new Map<string, { key: string; start: string; slots: SlotView[] }>();
  for (const slot of slots) {
    const key = dayKey(slot.start, timeZone);
    const group = groups.get(key) ?? { key, start: slot.start, slots: [] };
    group.slots.push(slot);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** The date as a calendar leaf: weekday, big day number, month. */
function DateLeaf({ iso, timeZone }: { iso: string; timeZone: string }) {
  return (
    <div aria-hidden="true" className="flex w-[4.75rem] shrink-0 flex-col items-center overflow-hidden rounded-control border border-line bg-surface text-center shadow-[var(--shadow-sm)]">
      <span className="w-full bg-accent py-1 text-caption font-bold uppercase text-accent-ink">{parts(iso, timeZone, { weekday: "short" })}</span>
      <span className="pt-1 font-display text-[2rem] font-extrabold leading-none tabular-nums">{parts(iso, timeZone, { day: "numeric" })}</span>
      <span className="pb-1.5 pt-0.5 text-caption text-muted">{parts(iso, timeZone, { month: "short" })}</span>
    </div>
  );
}

function VideoIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
      <rect x="2.5" y="5" width="10.5" height="10" rx="2" />
      <path d="M13 9l4.5-2.5v7L13 11" />
    </svg>
  );
}

function NextSession({ session, busy, timeZone, nowIso, onCancel }: { session: MemberSession; busy: boolean; timeZone: string; nowIso: string; onCancel: (id: number) => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="next-session" className="card card-hero mb-5 p-4 sm:p-5">
      <div className="flex gap-4">
        <DateLeaf iso={session.startAt} timeZone={timeZone} />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-small font-semibold text-accent">{untilLabel(session.startAt, nowIso, timeZone)}</p>
          <h3 id="next-session" className="m-0 font-display text-xl font-bold first-letter:uppercase">
            {dayHeading(session.startAt, timeZone).replace(",", "")}
          </h3>
          <p className="m-0 mt-0.5 font-semibold tabular-nums">
            {timeLabel(session.startAt, timeZone)} a {timeLabel(session.endAt, timeZone)}
            <span className="font-normal text-muted"> · hora de {zoneLabel(timeZone)}</span>
          </p>
          <p className={`${smallMuted} m-0 mt-0.5`}>Sesión con {session.mentorName}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
        {session.meetUrl ? (
          <a className={`${btnPrimary} inline-flex items-center gap-2`} href={session.meetUrl} target="_blank" rel="noopener noreferrer">
            <VideoIcon />
            Unirme a la reunión
          </a>
        ) : (
          <p className={`${smallMuted} m-0`}>El link de la reunión aparece acá apenas Google lo confirme.</p>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="text-small text-muted">¿Cancelar la sesión?</span>
              <Button variant="danger" size="sm" busy={busy} onClick={() => onCancel(session.id)}>
                Sí, cancelar
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
                No
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
              Cancelar sesión
            </Button>
          )}
        </span>
      </div>
      <p className="m-0 mt-3 text-caption text-muted">También te llegó la invitación por mail para agregarla a tu calendario.</p>
    </section>
  );
}

/** How the request becomes a session, depending on who is paid and whether it already is. */
function pendingText(mentor: string, price: number | null, paid: boolean): string {
  if (paid) return "Ya recibimos tu pago y estamos confirmando la sesión. Cuando quede confirmada te llega la invitación por mail.";
  if (price === null) return `La sesión se confirma cuando ${mentor} reciba el pago. Hasta entonces el horario no queda reservado. Cuando se confirme te llega la invitación por mail.`;
  return `Con Mercado Pago la sesión se confirma sola apenas pagás. Si pagás de otra forma, la confirma ${mentor} cuando reciba el pago. Hasta entonces el horario no queda reservado.`;
}

interface PendingRequestProps {
  request: MemberRequest;
  /** Null when it is not paid through Mercado Pago. */
  price: number | null;
  paid: boolean;
  busy: boolean;
  timeZone: string;
  nowIso: string;
  onCancel: (id: number) => void;
  onPay: () => void;
}

function PendingRequest({ request, price, paid, busy, timeZone, nowIso, onCancel, onPay }: PendingRequestProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="pending-request" className="card mb-5 p-4 sm:p-5">
      <div className="flex gap-4">
        <DateLeaf iso={request.startAt} timeZone={timeZone} />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-small font-semibold text-[var(--warn)]">Esperando confirmación · {untilLabel(request.startAt, nowIso, timeZone).toLowerCase()}</p>
          <h3 id="pending-request" className="m-0 font-display text-xl font-bold first-letter:uppercase">
            {dayHeading(request.startAt, timeZone).replace(",", "")}
          </h3>
          <p className="m-0 mt-0.5 font-semibold tabular-nums">
            {timeLabel(request.startAt, timeZone)} a {timeLabel(request.endAt, timeZone)}
            <span className="font-normal text-muted"> · hora de {zoneLabel(timeZone)}</span>
          </p>
          <p className={`${smallMuted} m-0 mt-0.5`}>Solicitud enviada a {request.mentorName}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
        <p className={`${smallMuted} m-0 min-w-0 flex-[1_1_16rem]`}>
          {pendingText(request.mentorName, price, paid)}
        </p>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="text-small text-muted">¿Cancelar la solicitud?</span>
              <Button variant="danger" size="sm" busy={busy} onClick={() => onCancel(request.id)}>
                Sí, cancelar
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
                No
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
              Cancelar solicitud
            </Button>
          )}
          {price !== null && !paid && !confirming ? (
            <Button variant="primary" busy={busy} onClick={onPay}>
              Pagar {pesos(price)}
            </Button>
          ) : null}
        </span>
      </div>
    </section>
  );
}

/** Why the member's last request did not become a session. */
function closedRequestText(request: MemberRequest, timeZone: string): string {
  const when = `${dayHeading(request.startAt, timeZone).replace(",", "")} a las ${timeLabel(request.startAt, timeZone)}`;
  return request.status === "declined"
    ? `${request.mentorName} no confirmó tu solicitud para el ${when}. Elegí otro horario.`
    : `El horario del ${when} ya no está disponible. Elegí otro.`;
}

function Quiet({ title, children }: { title: string; children: string }) {
  return (
    <section className="mb-5 rounded-card border border-dashed border-line-strong px-4 py-5 text-center">
      <h3 className="m-0 font-display text-base font-bold">{title}</h3>
      <p className={`${smallMuted} m-0 mx-auto mt-1 max-w-[42ch]`}>{children}</p>
    </section>
  );
}

function PastSessions({ past, timeZone }: { past: PastSession[]; timeZone: string }) {
  return (
    <section aria-labelledby="past-sessions" className="mt-6">
      <h3 id="past-sessions" className="m-0 flex items-baseline gap-2 font-display text-base font-bold">
        Tus sesiones anteriores
        <span className="tabular-nums text-muted">{past.length}</span>
      </h3>
      <ul className="m-0 mt-2 list-none rounded-card border border-line bg-surface px-4 py-1">
        {past.map((s) => (
          <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-2.5 text-small last:border-b-0">
            <span className="font-semibold first-letter:uppercase">
              {dayHeading(s.startAt, timeZone).replace(",", "")}
              <span className="font-normal tabular-nums text-muted"> · {timeLabel(s.startAt, timeZone)}</span>
            </span>
            <span className="text-muted">con {s.mentorName}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Booking({
  booking,
  day,
  selected,
  busy,
  timeZone,
  nowIso,
  onDay,
  onSelect,
  onConfirm,
  onPay,
}: Pick<MemberAgendaViewProps, "day" | "selected" | "busy" | "timeZone" | "nowIso" | "onDay" | "onSelect" | "onConfirm" | "onPay"> & { booking: MyBooking }) {
  const groups = groupByDay(booking.slots, timeZone);
  const current = groups.find((g) => g.key === day) ?? groups[0];
  const todayKey = dayKey(nowIso, timeZone);
  const tomorrowKey = dayKey(new Date(Date.parse(nowIso) + DAY_MS).toISOString(), timeZone);
  const mentor = booking.mentor?.name ?? "tu mentor/a";
  const price = booking.paidSessions > 0 ? null : booking.sessionPrice;
  const terms =
    booking.paidSessions > 0
      ? "Ya tenés una sesión paga: queda confirmada apenas elegís el horario."
      : price !== null
        ? "Pagás con Mercado Pago y queda confirmada."
        : `${mentor} confirma la sesión cuando recibe el pago.`;

  return (
    <section aria-labelledby="pick-slot" className="mb-5 overflow-hidden rounded-card border border-line bg-surface">
      <div className="px-4 pb-1 pt-4 sm:px-5">
        <h3 id="pick-slot" className="m-0 font-display text-lg font-bold">
          Reservá tu próxima sesión
        </h3>
        <p className={`${smallMuted} m-0 mt-0.5`}>
          Elegí un día y después un horario. Horarios en tu zona: {zoneLabel(timeZone)}. {terms}
        </p>
      </div>

      <div role="group" aria-label="Días con horarios libres" className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 py-3 sm:px-5">
        {groups.map((g) => {
          const on = g.key === current.key;
          const label = g.key === todayKey ? "Hoy" : g.key === tomorrowKey ? "Mañana" : parts(g.start, timeZone, { weekday: "short" });
          return (
            <button
              key={g.key}
              type="button"
              aria-pressed={on}
              aria-label={`${dayHeading(g.start, timeZone)}, ${g.slots.length} ${g.slots.length === 1 ? "horario" : "horarios"}`}
              disabled={busy}
              onClick={() => onDay(g.key)}
              className={`flex w-[4.5rem] shrink-0 snap-start flex-col items-center rounded-control border px-1 py-2 transition-colors duration-150 ${
                on
                  ? "border-accent bg-accent text-accent-ink shadow-[var(--shadow-sm)]"
                  : "border-line bg-[color-mix(in_srgb,var(--ink)_3%,transparent)] hover:border-line-strong"
              }`}
            >
              <span className={`text-caption font-semibold first-letter:uppercase ${on ? "" : "text-muted"}`}>{label}</span>
              <span className="font-display text-xl font-extrabold leading-tight tabular-nums">{parts(g.start, timeZone, { day: "numeric" })}</span>
              <span className={`text-[0.6875rem] ${on ? "" : "text-muted"}`}>
                {g.slots.length} {g.slots.length === 1 ? "lugar" : "lugares"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-line px-4 py-4 sm:px-5">
        <h4 className="m-0 text-small font-semibold first-letter:uppercase">{dayHeading(current.start, timeZone).replace(",", "")}</h4>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
          {current.slots.map((slot) => {
            const on = selected === slot.start;
            return (
              <button
                key={slot.start}
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => onSelect(slot.start)}
                className={`h-11 rounded-control border font-semibold tabular-nums transition-colors duration-150 ${
                  on
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] text-ink hover:bg-[color-mix(in_srgb,var(--accent)_18%,transparent)]"
                }`}
              >
                {timeLabel(slot.start, timeZone)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[color-mix(in_srgb,var(--ink)_4%,transparent)] px-4 py-3 sm:px-5">
        <p className="m-0 min-w-0 text-small">
          {selected ? (
            <>
              <span className="font-semibold first-letter:uppercase">
                {dayHeading(selected, timeZone).replace(",", "")} · {timeLabel(selected, timeZone)}
              </span>
              <span className="text-muted"> con {mentor}</span>
            </>
          ) : (
            <span className="text-muted">{booking.paidSessions > 0 ? "Elegí un horario para confirmar la sesión." : price !== null ? "Elegí un horario para reservar y pagar." : "Elegí un horario para enviar la solicitud."}</span>
          )}
        </p>
        {price !== null ? (
          <span className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" disabled={busy || !selected} onClick={onConfirm}>
              Pagar de otra forma
            </Button>
            <Button variant="primary" busy={busy} disabled={!selected} onClick={onPay}>
              Pagar {pesos(price)}
            </Button>
          </span>
        ) : (
          <Button variant="primary" busy={busy} disabled={!selected} onClick={onConfirm}>
            {booking.paidSessions > 0 ? "Confirmar sesión" : "Solicitar"}
          </Button>
        )}
      </div>
    </section>
  );
}

export function MemberAgendaView(props: MemberAgendaViewProps) {
  const { booking, loading, error, busy, timeZone, nowIso, onCancel, onCancelRequest, onPay, onRetry, confirmingPayment } = props;
  const request = booking?.next ? null : booking?.request;
  const header = <PageHead title="Agenda">{booking?.mentor ? `Tus sesiones con ${booking.mentor.name}.` : "Reservá una sesión con tu mentor/a."}</PageHead>;

  if (!booking) {
    return (
      <>
        {header}
        {loading ? (
          <p aria-busy="true" className={smallMuted}>
            Cargando…
          </p>
        ) : (
          <div role="alert" className="text-small text-muted">
            <p className="m-0">{BOOKING_ERROR_TEXT[error ?? "failed"]}</p>
            <Button className="mt-2" size="sm" onClick={onRetry}>
              Reintentar
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {header}
      {error ? (
        <div role="alert" className="mb-3 rounded-card border border-[color-mix(in_srgb,var(--warn)_30%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3 py-2.5 text-small">
          {BOOKING_ERROR_TEXT[error]}
        </div>
      ) : null}

      {request && request.status !== "pending" ? (
        <p role="status" className="m-0 mb-3 rounded-card border border-line bg-surface px-3 py-2.5 text-small">
          {closedRequestText(request, timeZone)}
        </p>
      ) : null}

      {booking.next ? (
        <NextSession key={booking.next.id} session={booking.next} busy={busy} timeZone={timeZone} nowIso={nowIso} onCancel={onCancel} />
      ) : request?.status === "pending" ? (
        <PendingRequest key={request.id} request={request} price={booking.sessionPrice} paid={booking.paidSessions > 0 || confirmingPayment} busy={busy} timeZone={timeZone} nowIso={nowIso} onCancel={onCancelRequest} onPay={onPay} />
      ) : !booking.ready ? (
        <Quiet title="Tu mentor/a todavía no habilitó la agenda">Cuando cargue sus horarios vas a poder reservar tu sesión desde acá.</Quiet>
      ) : booking.slots.length === 0 ? (
        <Quiet title="No quedan horarios libres">{`No hay lugares en los próximos ${BOOKING_WINDOW_DAYS} días. Volvé a mirar en unos días.`}</Quiet>
      ) : (
        <Booking {...props} booking={booking} />
      )}

      {booking.past.length ? <PastSessions past={booking.past} timeZone={timeZone} /> : null}
    </>
  );
}
