"use client";

import { useState } from "react";
import type { Availability, SlotMinutes, Weekday } from "../domain/availability";
import { saveAvailability } from "../infrastructure/agenda-actions";
import { AVAILABILITY_ERROR_TEXT } from "./booking-copy";
import { AvailabilityFormView } from "./availability-form-view";

export function AvailabilityFormContainer({ initial }: { initial: Availability }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  /** The hours as last saved: closing the dialog without saving goes back to them. */
  const [stored, setStored] = useState(initial);

  /** Any edit hides the previous outcome. */
  const edit = (change: (current: Availability) => Availability) => {
    setValue(change);
    setSaved(false);
    setError(null);
  };
  const setRanges = (day: Weekday, ranges: Availability["weekly"][Weekday]) =>
    edit((current) => ({ ...current, weekly: { ...current.weekly, [day]: ranges } }));

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveAvailability(value);
      if (result.ok) {
        setValue(result.availability);
        setStored(result.availability);
        setSaved(true);
        setOpen(false);
      } else {
        setError(AVAILABILITY_ERROR_TEXT[result.error]);
      }
    } catch {
      setError(AVAILABILITY_ERROR_TEXT.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AvailabilityFormView
      value={value}
      busy={busy}
      error={error}
      saved={saved}
      onTimezone={(timezone) => edit((c) => ({ ...c, timezone }))}
      onSlotMinutes={(slotMinutes: SlotMinutes) => edit((c) => ({ ...c, slotMinutes }))}
      onAddRange={(day) => {
        const existing = value.weekly[day];
        setRanges(day, [...existing, existing.length ? { start: "14:00", end: "18:00" } : { start: "09:00", end: "13:00" }]);
      }}
      onRemoveRange={(day, index) => setRanges(day, value.weekly[day].filter((_, i) => i !== index))}
      onChangeRange={(day, index, field, next) =>
        setRanges(day, value.weekly[day].map((r, i) => (i === index ? { ...r, [field]: next } : r)))
      }
      onSave={() => void save()}
      stored={stored}
      open={open}
      onOpen={() => {
        setSaved(false);
        setOpen(true);
      }}
      onClose={() => {
        if (busy) return;
        setValue(stored);
        setError(null);
        setOpen(false);
      }}
    />
  );
}
