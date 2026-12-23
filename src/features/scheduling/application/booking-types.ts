/** Serializable shapes shared by the booking service, the server actions and the UI. Dates are ISO strings. */

export interface SlotView {
  start: string;
  end: string;
}

/** A member's own upcoming session. */
export interface MemberSession {
  id: number;
  startAt: string;
  endAt: string;
  /** Empty while Google has not returned the link yet. */
  meetUrl: string;
  mentorName: string;
}

/** A session the member already had. */
export interface PastSession {
  id: number;
  startAt: string;
  mentorName: string;
}

/**
 * The member's latest request for a time still ahead: pending (waiting for the recruiter to confirm the
 * payment), declined, or unavailable (the time went to someone else).
 */
export interface MemberRequest {
  id: number;
  startAt: string;
  endAt: string;
  status: "pending" | "declined" | "unavailable";
  mentorName: string;
}

/** Everything the member's Agenda tab shows. `slots` is only filled when ready, without an upcoming session or a pending request. */
export interface MyBooking {
  mentor: { name: string } | null;
  ready: boolean;
  next: MemberSession | null;
  /** Null when there is an upcoming session. */
  request: MemberRequest | null;
  slots: SlotView[];
  /** Sessions that already ended, newest first. */
  past: PastSession[];
  /** Pesos a session costs through Mercado Pago; null when it is not paid here (another coach's member, or no payments set up). */
  sessionPrice: number | null;
  /** Sessions already paid and still to be booked. */
  paidSessions: number;
}

export interface Person {
  id: string;
  name: string;
  email: string;
}

/** An upcoming session as staff see it. */
export interface StaffSession {
  id: number;
  startAt: string;
  endAt: string;
  meetUrl: string;
  member: Person;
  recruiter: Person;
}

/** A pending request as staff see it. */
export interface StaffRequest {
  id: number;
  startAt: string;
  endAt: string;
  member: Person;
  recruiter: Person;
}

export type BookError = "invalid_start" | "not_ready" | "already_booked" | "already_requested" | "slot_taken" | "calendar_error";
export type CancelError = "forbidden" | "calendar_error";
/** `gone`: the request was already answered, cancelled, or its time has passed. */
export type ConfirmError = "forbidden" | "gone" | "already_booked" | "slot_taken" | "calendar_error";
