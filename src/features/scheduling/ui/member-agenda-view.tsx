"use client";

import { useState } from "react";
import { Button, PageHead } from "@/shared/ui/primitives";
import { btnPrimary, panel, smallMuted } from "@/shared/ui/styles";
import type { MemberSession, MyBooking, SlotView } from "../application/booking-types";
import { BOOKING_WINDOW_DAYS } from "../domain/slots";
import type { BookingActionError } from "../infrastructure/booking-actions";
import { BOOKING_ERROR_TEXT } from "./booking-copy";
import { dayHeading, dayKey, longWhen, timeLabel, zoneLabel } from "./format";

export interface MemberAgendaViewProps {
  /** Null while loading or when loading failed. */
  booking: MyBooking | null;
  loading: boolean;
  /** The error of the last load or action. */
  error: BookingActionError | null;
  selected: string | null;
  busy: boolean;
  timeZone: string;
  onSelect: (start: string) => void;
  onConfirm: () => void;
  onCancel: (id: number) => void;
  onRetry: () => void;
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

function NextSession({ session, busy, timeZone, onCancel }: { session: MemberSession; busy: boolean; timeZone: string; onCancel: (id: number) => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="next-session" className={`${panel} flex flex-wrap items-center justify-between gap-x-4 gap-y-3`}>
      <div className="min-w-0">
        <h3 id="next-session" className="m-0 font-display text-base font-bold">
          Tu próxima sesión
        </h3>
        <p className="m-0 mt-0.5 text-small">
          {longWhen(session.startAt, timeZone)} <span className="text-muted">({zoneLabel(timeZone)})</span>
        </p>
        <p className={`${smallMuted} m-0`}>Con {session.mentorName}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {session.meetUrl ? (
          <a className={btnPrimary} href={session.meetUrl} target="_blank" rel="noopener noreferrer">
            Unirme a la reunión
          </a>
        ) : null}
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
      </div>
    </section>
  );
}

export function MemberAgendaView({
  booking,
  loading,
  error,
  selected,
  busy,
  timeZone,
  onSelect,
  onConfirm,
  onCancel,
  onRetry,
}: MemberAgendaViewProps) {
  const header = <PageHead title="Agenda">{booking?.mentor ? `Sesiones con ${booking.mentor.name}.` : "Reservá una sesión con tu mentor/a."}</PageHead>;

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

  const groups = groupByDay(booking.slots, timeZone);
  return (
    <>
      {header}
      {error ? (
        <div role="alert" className="mb-3 rounded-card border border-[color-mix(in_srgb,var(--warn)_30%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] px-3 py-2.5 text-small">
          {BOOKING_ERROR_TEXT[error]}
        </div>
      ) : null}

      {booking.next ? (
        <NextSession key={booking.next.id} session={booking.next} busy={busy} timeZone={timeZone} onCancel={onCancel} />
      ) : !booking.ready ? (
        <p className={`${panel} m-0 text-small text-muted`}>Tu mentor/a todavía no habilitó la agenda.</p>
      ) : groups.length === 0 ? (
        <p className={`${panel} m-0 text-small text-muted`}>No hay horarios libres en los próximos {BOOKING_WINDOW_DAYS} días. Volvé a mirar más adelante.</p>
      ) : (
        <section aria-labelledby="pick-slot" className={panel}>
          <h3 id="pick-slot" className="m-0 font-display text-base font-bold">
            Elegí un horario
          </h3>
          <p className={`${smallMuted} m-0 mb-2`}>
            Horarios en tu zona: {zoneLabel(timeZone)} ({timeZone}).
          </p>
          <div className="flex flex-col">
            {groups.map((group) => (
              <div key={group.key} className="grid gap-x-4 gap-y-1.5 border-t border-line py-2.5 sm:grid-cols-[13rem_1fr]">
                <h4 className="m-0 py-1 text-small font-semibold">{dayHeading(group.start, timeZone)}</h4>
                <div className="flex flex-wrap gap-1.5">
                  {group.slots.map((slot) => (
                    <Button
                      key={slot.start}
                      size="sm"
                      variant={selected === slot.start ? "primary" : "secondary"}
                      aria-pressed={selected === slot.start}
                      disabled={busy}
                      onClick={() => onSelect(slot.start)}
                    >
                      {timeLabel(slot.start, timeZone)}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className={`${smallMuted} m-0`}>{selected ? longWhen(selected, timeZone) : "Elegí un día y una hora."}</p>
            <Button variant="primary" busy={busy} disabled={!selected} onClick={onConfirm}>
              Confirmar
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
