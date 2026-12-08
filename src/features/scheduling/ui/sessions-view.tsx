"use client";

import Link from "next/link";
import { useState } from "react";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { Button } from "@/shared/ui/primitives";
import { smallMuted } from "@/shared/ui/styles";
import type { StaffSession } from "../application/booking-types";
import { shortWhen } from "./format";

export interface SessionsViewProps {
  sessions: StaffSession[];
  showRecruiter: boolean;
  timeZone: string;
  /** Names of recruiters whose calendar is disconnected, so their sessions could not be checked. */
  disconnectedNames: string[];
  busyId: number | null;
  error: string | null;
  onCancel: (id: number) => void;
}

function CancelControl({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        Cancelar
      </Button>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      <Button variant="danger" size="sm" busy={busy} onClick={onCancel}>
        Sí, cancelar
      </Button>
      <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
        No
      </Button>
    </span>
  );
}

export function SessionsView({ sessions, showRecruiter, timeZone, disconnectedNames, busyId, error, onCancel }: SessionsViewProps) {
  return (
    <section aria-labelledby="upcoming-sessions" className="mb-4 rounded-card border border-line bg-surface px-4 py-2.5">
      <h2 id="upcoming-sessions" className="m-0 flex items-baseline gap-2 font-display text-base font-bold">
        Próximas sesiones
        <span className="tabular-nums text-muted">{sessions.length}</span>
      </h2>
      {disconnectedNames.length ? (
        <p className={`${smallMuted} m-0 mt-1`}>
          {disconnectedNames.join(", ")} {disconnectedNames.length === 1 ? "desconectó" : "desconectaron"} su calendario: no pudimos revisar sus sesiones con Google.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 mt-1 text-small text-[var(--bad)]">
          {error}
        </p>
      ) : null}
      {sessions.length ? (
        <ul className="m-0 mt-1.5 list-none p-0">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-2 text-small">
              <span className="min-w-[9.5rem] font-semibold tabular-nums" title={timeZone}>
                {shortWhen(s.startAt, timeZone)}
              </span>
              <Link href={memberPath(s.member.id)} className="min-w-0 max-w-[16rem] truncate font-semibold hover:underline">
                {s.member.name || s.member.email}
              </Link>
              {showRecruiter ? <span className="text-muted">{s.recruiter.name || s.recruiter.email}</span> : null}
              <span className="ml-auto flex items-center gap-2">
                {s.meetUrl ? (
                  <a href={s.meetUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
                    Meet
                  </a>
                ) : null}
                <CancelControl busy={busyId === s.id} onCancel={() => onCancel(s.id)} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${smallMuted} m-0 mt-1`}>No hay sesiones próximas.</p>
      )}
    </section>
  );
}
