"use client";

import { useCallback, useEffect, useState } from "react";
import type { MyBooking } from "../application/booking-types";
import { bookSession, cancelMyRequest, cancelMySession, getMyBooking, payMySession, type BookingActionError, type BookingResult } from "../infrastructure/booking-actions";
import { browserTimeZone } from "./format";
import { MemberAgendaView } from "./member-agenda-view";

/** After these the member's view of the offer is stale: reload it. */
const STALE: BookingActionError[] = ["slot_taken", "already_booked", "already_requested", "not_ready"];

/** How often, and how many times, the Agenda looks for a payment just made. */
const PAYMENT_CHECK_MS = 4_000;
const PAYMENT_CHECKS = 10;

/** Whether Mercado Pago sent the member back with the payment made. Only for the wait: it proves nothing. */
function cameBackPaid(): boolean {
  return new URLSearchParams(window.location.search).get("status") === "approved";
}

/** The payment just made, for the server to look at it. */
const paymentJustMade = (): string | undefined => (cameBackPaid() ? (new URLSearchParams(window.location.search).get("payment_id") ?? undefined) : undefined);

/** Leaves only the tab in the address, so a reload does not wait for the same payment again. */
function forgetPayment(): void {
  window.history.replaceState(window.history.state, "", `${window.location.pathname}?tab=agenda`);
}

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
  const [checksLeft, setChecksLeft] = useState(() => (cameBackPaid() ? PAYMENT_CHECKS : 0));
  const [paymentId] = useState(paymentJustMade);
  const confirmingPayment = checksLeft > 0 && booking?.request?.status === "pending" && !booking.next;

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
      apply(await getMyBooking(paymentId));
    } catch {
      setError("failed");
    } finally {
      setLoading(false);
    }
  }, [apply, paymentId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server once, when the tab opens
    void load();
  }, [load]);

  useEffect(() => {
    if (cameBackPaid()) forgetPayment();
  }, []);

  useEffect(() => {
    if (!confirmingPayment) return;
    const timer = setTimeout(async () => {
      const fresh = await getMyBooking(paymentId).catch(() => null);
      if (fresh?.ok) setBooking(fresh.booking);
      setChecksLeft((left) => left - 1);
    }, PAYMENT_CHECK_MS);
    return () => clearTimeout(timer);
  }, [confirmingPayment, checksLeft, paymentId]);

  /** Saves the time first: if Mercado Pago does not open, the request is there to pay later. */
  const pay = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (selected) {
        const asked = await bookSession(selected);
        setSelected(null);
        if (!asked.ok) {
          const fresh = STALE.includes(asked.error) ? await getMyBooking() : null;
          if (fresh?.ok) setBooking(fresh.booking);
          setError(asked.error);
          setBusy(false);
          return;
        }
        setBooking(asked.booking);
      }
      const payment = await payMySession();
      if (payment.ok) {
        // Stays busy until the browser leaves.
        window.location.assign(payment.url);
        return;
      }
      setError(payment.error);
    } catch {
      setError("payment_failed");
    }
    setBusy(false);
  };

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
      confirmingPayment={confirmingPayment}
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
      onPay={() => void pay()}
      onCancel={(id) => void run(() => cancelMySession(id))}
      onCancelRequest={(id) => void run(() => cancelMyRequest(id))}
      onRetry={() => void load()}
    />
  );
}
