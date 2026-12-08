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

/** Everything the member's Agenda tab shows. `slots` is only filled when ready and without an upcoming session. */
export interface MyBooking {
  mentor: { name: string } | null;
  ready: boolean;
  next: MemberSession | null;
  slots: SlotView[];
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

export type BookError = "invalid_start" | "not_ready" | "already_booked" | "slot_taken" | "calendar_error";
export type CancelError = "forbidden" | "calendar_error";
