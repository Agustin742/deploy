"use client";

import Link from "next/link";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { Button } from "@/shared/ui/primitives";
import { smallMuted } from "@/shared/ui/styles";
import type { StaffRequest } from "../application/booking-types";
import { dayHeading, timeLabel } from "./format";

export interface RequestsViewProps {
  requests: StaffRequest[];
  showRecruiter: boolean;
  timeZone: string;
  /** The request an answer is running for. */
  busyId: number | null;
  error: string | null;
  onConfirm: (id: number) => void;
  onDecline: (id: number) => void;
}

/** Pending session requests: the recruiter confirms one when the payment is received. */
export function RequestsView({ requests, showRecruiter, timeZone, busyId, error, onConfirm, onDecline }: RequestsViewProps) {
  if (!requests.length) return null;
  return (
    <section aria-labelledby="session-requests" className="rounded-card border border-[color-mix(in_srgb,var(--warn)_35%,transparent)] bg-surface px-4 py-3">
      <h2 id="session-requests" className="m-0 flex items-baseline gap-2 font-display text-base font-bold">
        Solicitudes por confirmar
        <span className="tabular-nums text-muted">{requests.length}</span>
      </h2>
      <p className={`${smallMuted} m-0 mt-0.5`}>Confirmá cuando recibas el pago: recién ahí se reserva el horario y se crea el Meet.</p>
      {error ? (
        <p role="alert" className="m-0 mt-1 text-small text-[var(--bad)]">
          {error}
        </p>
      ) : null}
      <ul className="m-0 mt-2 list-none p-0">
        {requests.map((r) => {
          const busy = busyId === r.id;
          return (
            <li key={r.id} className="border-t border-line py-2 first:border-t-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-small font-semibold first-letter:uppercase">
                  {dayHeading(r.startAt, timeZone).replace(",", "")}
                  <span className="tabular-nums"> · {timeLabel(r.startAt, timeZone)}</span>
                </span>
                <Link href={memberPath(r.member.id)} className="min-w-0 truncate text-small hover:underline">
                  {r.member.name || r.member.email}
                </Link>
              </div>
              {showRecruiter ? <span className="block truncate text-caption text-muted">con {r.recruiter.name || r.recruiter.email}</span> : null}
              <div className="mt-1.5 flex gap-1.5">
                <Button variant="primary" size="sm" busy={busy} disabled={busyId !== null && !busy} onClick={() => onConfirm(r.id)}>
                  Confirmar pago
                </Button>
                <Button variant="ghost" size="sm" disabled={busyId !== null} onClick={() => onDecline(r.id)}>
                  Rechazar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
