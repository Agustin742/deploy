/** Why a purchase is stopped before any money moves. */
export type PurchaseObstacle =
  /** Has access without an end date: paying would add nothing. */
  | "already_enabled"
  /** Has, or had, the access of another plan: a payment never changes a role. */
  | "other_role"
  /** Followed by a coach who is not one of the founders: their sessions are not paid here. */
  | "other_coach"
  /** Their coach's access ended and took theirs along: the founders have to release them first. */
  | "coach_ended"
  | "subscription_running"
  /** A new subscription would not add to the time already there. */
  | "time_left"
  | "too_many";

export type PurchaseError = PurchaseObstacle | "invalid_email" | "invalid_payer_email" | "unavailable" | "failed";

/** `url` is the page of Mercado Pago where the person pays. */
export type PurchaseResult = { ok: true; url: string } | { ok: false; error: PurchaseError };
