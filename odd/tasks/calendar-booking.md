Objective: members book sessions with their recruiter from the app; the session lands in the recruiter's Google Calendar (with Meet) and shows in the app. Roadmap P2.
Branch: feat/calendar-booking. Delivery: ask-on-risk. Test runner: pnpm vitest (unit; db needs Docker).

## Specs

- S1 Requirement. User: "Lo que me interesa es que los recruiters puedan ver en la app y en su calendar las citas y poder hacerlas desde las apps". Decision: "Si vamos por calendar" (Google Calendar API directly; Cal.com rejected for cost: "el precio es demasiado, no estamos para esos gastos").
- S2 Connect Google Calendar (owners and admins). Own OAuth flow, separate from sign-in (Better Auth untouched).
  - Scopes: `https://www.googleapis.com/auth/calendar.freebusy` and `https://www.googleapis.com/auth/calendar.events.owned`; `access_type=offline`, `prompt=consent`, CSRF `state` in an httpOnly cookie.
  - Reuses `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Redirect URI `{BETTER_AUTH_URL}/api/calendar/callback` must be registered in the OAuth client.
  - Refresh token stored encrypted (AES-256-GCM, key derived with HKDF from `BETTER_AUTH_SECRET`). Rotating that secret means recruiters reconnect.
  - Disconnect revokes the token and deletes it.
- S3 Availability (staff). Per recruiter: weekly hours (ranges per weekday), session length 30, 45 or 60 minutes (default 45), time zone (default America/Argentina/Buenos_Aires).
- S4 Booking (members). A member books with their mentor (`mentor_email`); the owner pool books with the first owner in `OWNER_EMAILS` who connected a calendar.
  - Free slots = weekly hours minus Google busy times, from 12 hours ahead (assumption) up to 14 days (assumption).
  - Booking creates an event in the recruiter's primary calendar: member as attendee, Meet link, `sendUpdates=all` (Google emails the invite).
  - One upcoming session per member at a time (confirmed by the user on 2026-12-08).
  - No double booking: busy check right before insert, plus a unique (recruiter, start) row.
- S5 Seeing and cancelling. Member: their next session with the Meet link, and cancel. Staff: a new "Agenda" admin tab with the connection, availability and upcoming sessions (owner sees everyone's). Cancel deletes the Google event (`sendUpdates=all`).
  - Sessions changed or deleted directly in Google are reconciled when the list is read.
- S6 Setup guide for the client: Google Cloud project, Calendar API, consent screen, scopes, redirect URIs, publishing to production and verification (in Testing, connections expire every 7 days).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S3, S4 | delegated (context backstop; parallel with T2) | done | 39b83a6, 25 unit tests |
| T2 | S2, S4, S5 | delegated (context backstop; parallel with T1) | done | 42535cc, 40 unit + 19 db tests, migration 0006 |
| T3 | S2, S3, S5 | delegated with T4 (context backstop) | done | 6ae8644 |
| T4 | S4, S5 | delegated with T3 (context backstop) | done | 6ae8644, race fix below |
| T5 | S6 | inline | done | https://claude.ai/artifact/4iAY7YrZqUByxLgwBR1E1R |
| T6 | S2-S5 | odd-verify (high risk: item 2 credentials, item 1 migration) | done | S1-S5 PASS, no blockers |

- T1 scheduling domain: availability model and validation, free-slot computation with time zones (pure, unit tests).
- T2 Google integration: schema and migration, token crypto, OAuth connect/callback routes, Calendar client (freebusy, insert with Meet, get, delete), repositories.
- T3 Staff "Agenda" tab: connect/disconnect, availability form, upcoming sessions.
- T4 Member booking: slots, book, next session, cancel, reconcile.

## Log

- L1 (2026-12-08) User: "Si vamos por calendar".
- L2 (2026-12-08) T1 and T2 committed (39b83a6, 42535cc). T2 decisions: updated_at uses $onUpdate (MySQL 8 rejects DEFAULT (now()) with ON UPDATE); accessTokenFor deletes the connection on invalid_grant or undecryptable token; state cookie path /api/calendar. T5: one combined Google setup guide (sign-in + calendar) published as an artifact; the old B3 guide link was not readable from this account.
- L3 (2026-12-08) User asked that the client send the OAuth credentials to Agustín, who sets the env vars; guide step 7 changed. User: "quita esto: No lo mandes por WhatsApp ni por mail: compartilo con un gestor de contraseñas (...). El ID de cliente no es secreto y lo podés mandar por cualquier medio." Removed.
- L4 (2026-12-08) T6 verifier: S1-S5 PASS, no blockers, S6 lives in the artifact. Finding fixed: the same member booking two slots at once got two sessions (RED: both ok; GREEN after the oldest-row-wins recheck, 21/21). Open non-blocking: orphan row with empty event id if the process dies mid-booking; admins can cancel in-scope sessions they do not list. Real Google calls untested until the client sends credentials.
- L5 (2026-12-08) User: "Ok, pero no me gusta visualmente. De una pasada con Impeccable, me gustaría que sea más como un calendario, pero del lado izquierdo y con el lado derecho la parte de las siguientes citas y de lo que tenés ahora armado. O sea, que sea más fácil entender cuándo te necesita, con quién te necesita y también que pueda aparecer a quién deberías preguntarle si tendrían que tener una cita pronto." Done (T7, inline): calendar of the booking window on the left (open hours dashed, sessions as chips linking to the member), right column with sessions grouped Hoy/Mañana/date, "Ofreceles una sesión" and hours folded behind a summary. Assumptions: a member is due a session 21 days after the last one; suggestions are the admin's own members, or the owner pool for owners. RED/GREEN: calendar-days and session-suggestions unit tests (9), agenda-views UI tests (15), lastSessionByMember db test (written after the query, no RED).
- L6 (2026-12-08) User: "Ahora darle el botón para desplegar y editar los horarios se ve horrible. Se descolapsa. Es una muy mala idea como está implementado. De que sea un colapsable. No deberíamos decir que sea un modal." Done: hours card is fixed (summary + Editar / Cargar horarios) and the editor opens in a native <dialog> modal (shared/ui/dialog.tsx): fixed header and footer, scrolling days, Guardar saves and closes, Cancelar / Escape / backdrop / close discard edits, page scroll locked, focus starts on the first field. Times use 24-hour half-hour selects (native time inputs showed a. m./p. m.).
- L7 (2026-12-08) User: "Bien, hablar en modal es una puta mierda. No tiene sentido que esté todo el mismo color, no hay un orden jerárquico, falta diferenciar cosas. Bastante decepcionado estoy." Redesigned the hours dialog: tinted settings band (zone + 30/45/60 segmented control), "Días y horarios" as the main area with open days in bold with an accent dot, each range an accent-tinted block with an icon remove, a 06–24 day strip per open day, closed days muted with "No atendés", accent add buttons, tinted action bar.
- L8 (2026-12-08) User on the member preview: "¿En serio? ¿Esa es la vista del usuario? ... está horrible". Approved structure ("Sí, mándale"): next session on top, booking by day then time with a confirm bar, past sessions below. Added `past` to MyBooking (listPastByMember, newest first, 12 max, unconfirmed bookings left out) and rebuilt member-agenda-view.
- L9 (2026-12-08) User asked why booking disappears after one session; options explained (one, up to N, no limit). User: "No, no, bueno, creo que me convenciste, déjamelo así." One upcoming session per member stays.
