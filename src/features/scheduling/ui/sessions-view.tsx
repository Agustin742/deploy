"use client";

import Link from "next/link";
import { useState } from "react";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { Button } from "@/shared/ui/primitives";
import { smallMuted } from "@/shared/ui/styles";
import type { StaffSession } from "../application/booking-types";
import { dayHeading, dayKey, timeLabel } from "./format";

export interface SessionsViewProps {
  sessions: StaffSession[];
  showRecruiter: boolean;
  timeZone: string;
  /** Server time, so "Hoy" and "Mañana" match the calendar; without it days show as dates. */
  nowIso?: string;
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

const DAY_MS = 86_400_000;

/** "Hoy", "Mañana" or "jueves 10 de diciembre", for the day group headings. */
function dayLabel(iso: string, timeZone: string, nowIso: string | undefined): string {
  const key = dayKey(iso, timeZone);
  if (nowIso) {
    if (key === dayKey(nowIso, timeZone)) return "Hoy";
    if (key === dayKey(new Date(new Date(nowIso).getTime() + DAY_MS).toISOString(), timeZone)) return "Mañana";
  }
  return dayHeading(iso, timeZone).replace(",", "");
}

export function SessionsView({ sessions, showRecruiter, timeZone, nowIso, disconnectedNames, busyId, error, onCancel }: SessionsViewProps) {
  const groups: { key: string; label: string; items: StaffSession[] }[] = [];
  for (const s of sessions) {
    const key = dayKey(s.startAt, timeZone);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(s);
    else groups.push({ key, label: dayLabel(s.startAt, timeZone, nowIso), items: [s] });
  }

  return (
    <section aria-labelledby="upcoming-sessions" className="rounded-card border border-line bg-surface px-4 py-3">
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
      {groups.length ? (
        <div className="mt-2 flex flex-col gap-3">
          {groups.map((group) => (
            <div key={group.key}>
              <h3 className="m-0 text-caption font-semibold text-muted first-letter:uppercase">{group.label}</h3>
              <ul className="m-0 mt-1 list-none p-0">
                {group.items.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 border-t border-line py-1.5 first:border-t-0">
                    <span className="w-12 shrink-0 font-display text-base font-bold tabular-nums leading-6" title={timeZone}>
                      {timeLabel(s.startAt, timeZone)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <span className="min-w-0">
                        <Link href={memberPath(s.member.id)} className="block truncate text-small font-semibold leading-6 hover:underline">
                          {s.member.name || s.member.email}
                        </Link>
                        {showRecruiter ? <span className="block truncate text-caption text-muted">con {s.recruiter.name || s.recruiter.email}</span> : null}
                      </span>
                      <span className="flex items-center gap-1">
                        {s.meetUrl ? (
                          <a href={s.meetUrl} target="_blank" rel="noopener noreferrer" className="px-1.5 text-small font-semibold text-accent hover:underline">
                            Meet
                          </a>
                        ) : null}
                        <CancelControl busy={busyId === s.id} onCancel={() => onCancel(s.id)} />
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className={`${smallMuted} m-0 mt-1`}>No hay sesiones próximas.</p>
      )}
    </section>
  );
}
