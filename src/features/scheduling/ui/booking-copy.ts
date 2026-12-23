import type { BookingActionError } from "../infrastructure/booking-actions";
import type { AvailabilityError } from "../domain/availability";

/** Spanish texts of the errors the scheduling server actions return. */
export const BOOKING_ERROR_TEXT: Record<BookingActionError, string> = {
  slot_taken: "Ese horario se acaba de ocupar, elegí otro.",
  invalid_start: "Ese horario no es válido, elegí otro.",
  not_ready: "Tu mentor/a todavía no habilitó la agenda.",
  already_booked: "Ya tenés una sesión reservada.",
  already_requested: "Ya tenés una solicitud esperando confirmación.",
  calendar_error: "No pudimos hablar con Google Calendar. Probá de nuevo en unos minutos.",
  payment_failed: "No pudimos abrir Mercado Pago y no se cobró nada. Tu pedido quedó guardado: probá pagar de nuevo.",
  forbidden: "Tu cuenta no puede reservar sesiones.",
  failed: "Algo salió mal. Probá de nuevo.",
};

export const AVAILABILITY_ERROR_TEXT: Record<AvailabilityError | "forbidden" | "failed", string> = {
  invalid_timezone: "La zona horaria no es válida.",
  invalid_slot: "La duración de la sesión no es válida.",
  invalid_range: "Revisá los horarios: la hora de inicio tiene que ser anterior a la de fin.",
  overlapping_ranges: "Hay horarios que se pisan en un mismo día.",
  forbidden: "No tenés permiso para guardar horarios.",
  failed: "No pudimos guardar. Probá de nuevo.",
};

export const REQUEST_ERROR_TEXT = {
  forbidden: "No podés responder esta solicitud.",
  gone: "Esa solicitud ya no está pendiente.",
  already_booked: "Ese miembro ya tiene una sesión reservada. Podés rechazar esta solicitud.",
  slot_taken: "Ese horario ya no está libre en tu Google Calendar. La solicitud quedó como no disponible.",
  calendar_error: "No pudimos hablar con Google Calendar. Revisá la conexión y probá de nuevo.",
  failed: "Algo salió mal. Probá de nuevo.",
} as const;

export const CANCEL_ERROR_TEXT = {
  forbidden: "No podés cancelar esta sesión.",
  calendar_error: "No pudimos cancelar el evento en Google Calendar. Probá de nuevo en unos minutos.",
  failed: "Algo salió mal. Probá de nuevo.",
} as const;
