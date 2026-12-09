"use client";

import { useCallback, useEffect, useState } from "react";
import type { MyBooking } from "../application/booking-types";
import { bookSession, cancelMyRequest, cancelMySession, getMyBooking, type BookingActionError, type BookingResult } from "../infrastructure/booking-actions";
import { browserTimeZone } from "./format";
import { MemberAgendaView } from "./member-agenda-view";

/** After these the member's view of the offer is stale: reload it. */
const STALE: BookingActionError[] = ["slot_taken", "already_booked", "already_requested", "not_ready"];

/** The member's Agenda tab. Loads when opened; every action answers with the fresh booking. */
export function MemberAgendaContainer() {
  const [booking, setBooking] = useState<MyBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BookingActionError | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  // The tab renders on the client only, so the browser clock is the one the member reads.
  const [nowIso] = useState(() => new Date().toISOString());
  const [busy, setBusy] = useState(false);
  const [timeZone] = useState(browserTimeZone);

  const apply = useCallback((result: BookingResult) => {
    if (result.ok) {
      setBooking(result.booking);
      setError(null);
    } else {
      setError(result.error);
    }
    return result;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      apply(await getMyBooking());
    } catch {
      setError("failed");
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server once, when the tab opens
    void load();
  }, [load]);

  const run = async (action: () => Promise<BookingResult>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        apply(result);
        setSelected(null);
      } else {
        setSelected(null);
        if (STALE.includes(result.error)) {
          const fresh = await getMyBooking();
          if (fresh.ok) setBooking(fresh.booking);
        }
        setError(result.error);
      }
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <MemberAgendaView
      booking={booking}
      loading={loading}
      error={error}
      day={day}
      selected={selected}
      busy={busy}
      timeZone={timeZone}
      nowIso={nowIso}
      onDay={(next) => {
        setDay(next);
        setSelected(null);
        setError(null);
      }}
      onSelect={(start) => {
        setSelected(start);
        setError(null);
      }}
      onConfirm={() => selected && void run(() => bookSession(selected))}
      onCancel={(id) => void run(() => cancelMySession(id))}
      onCancelRequest={(id) => void run(() => cancelMyRequest(id))}
      onRetry={() => void load()}
    />
  );
}
