Objective: a member's booking becomes a request; the session is confirmed (slot blocked, Google event with Meet) only when the recruiter confirms the payment.
Branch: feat/booking-approval. Delivery: ask-on-risk. Test runner: pnpm vitest (unit; db project needs Docker, one file at a time).

## Specs

- S1 Client rule (via the owner): "the calendar only log a date when she received the payment". "the user can dating but no locke the date or the hour" and "when the recruiter accept or mark the payment is received, then the date login".
- S2 Pending requests do not block the slot. Owner: "I think it's better don't block the data. Only block when the recruiter mark accept." Several members may request the same time.
- S3 Member: picking a day and time creates a pending request (no Google event, no Meet). The Agenda shows it as pending, with the note that it is confirmed when the payment is received, and the member can cancel it. One upcoming session or pending request per member at a time.
- S4 Recruiter (Agenda page): pending requests with "Confirmar pago" and "Rechazar". Confirming re-checks the recruiter's Google Calendar; if free, the session is created exactly as booking did before (row, event with the member as attendee, Meet). If taken, the recruiter sees that the time is no longer free.
- S5 After a confirmation, the other pending requests for that recruiter and time are closed as unavailable; the member sees it and can pick another time. A rejected request is shown to the member the same way.
- Assumption: same permissions as cancelling (owner any request, admin the ones held with them or for members they follow). The recruiter is not emailed about new requests (follow-up).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S5 | inline (no writer reason) | done | see commit; unit 971/971, db: booking-service 31, booking-actions 7, agenda-actions 5, schema 7, migrate-on-start 3 |

Risk: item 1 (new table + migration 0008; additive, no existing data changes).

## Log

- L1 (2026-12-09) User: "And the client says me the calendar only log a date when she received the payment. Then I think the user can dating but no locke the date or the hour. You understand me? And when the recruiter accept or mark the payment is received, then the date login."
- L2 (2026-12-09) User: "I think it's better don't block the data. Only block when the recruiter mark accept." Then "Okay, you can go." after the plan in S3-S5.
- L3 Design: new table `session_requests` (status pending | declined | unavailable) instead of a status on `appointments`, so the unique (recruiter, start) index keeps backing "no double booking" for confirmed sessions only.
- L4 (2026-12-09) Done. Migration 0008 adds `session_requests`. Tests written alongside the code, not RED first (honest note). Not checked in a browser: the flow needs a signed-in member and a connected Google Calendar. Follow-up: nobody emails the recruiter about a new request; she sees it on the Agenda page.
