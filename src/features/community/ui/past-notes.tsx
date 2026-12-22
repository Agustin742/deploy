"use client";

import { useEffect, useState } from "react";
import type { PastNote } from "../domain/board";
import { loadPastNotes } from "../infrastructure/board-actions";

const month = (iso: string) => new Intl.DateTimeFormat("es-AR", { month: "long" }).format(new Date(iso));

/** What the person pinned before and already came off. Nothing at all when there is none. */
export function PastNotes({ personId, className }: { personId: number; className: string }) {
  const [notes, setNotes] = useState<PastNote[]>([]);
  useEffect(() => {
    let live = true;
    loadPastNotes(personId)
      .then((result) => {
        if (live && result.ok) setNotes(result.notes);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [personId]);
  if (!notes.length) return null;
  return (
    <div className={className}>
      <dt className="font-semibold sm:pt-0.5">Pasó por el corcho</dt>
      <dd className="m-0 grid max-w-[52ch] gap-1.5 break-words text-lg">
        {notes.map((n) => (
          <p key={n.id} className="m-0">
            {n.text} <span className="text-base text-muted">{month(n.pinnedAt)}</span>
          </p>
        ))}
      </dd>
    </div>
  );
}
