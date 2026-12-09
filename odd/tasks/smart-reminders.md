Objective: P10 smart application reminders: status- and time-based questions in Resumen, answered with one tap that updates the application, each answer giving something back (docs/product-roadmap.md P10).
Branch: feat/smart-reminders. Delivery: ask-on-risk. Test runner: pnpm vitest (`--project unit`; `--project db <file>` needs Docker).

## Specs

- S1 Rule (owner, verbatim): "cada dato que la persona carga le tiene que devolver algo y de que se le dé feedback constante al cliente de, che, ¿hiciste esto? ¿No hiciste esto? ¿Te llegó algo? ¿No te llegó algo?"
- S2 Reminders are not plain follow-ups (owner, verbatim): "que no sean simplemente unos follow-ups simples de hace 7 días más por postulación, sino hacerlos un poco más interesantes, según el estado, el tiempo, esas cosas, digamos. Como para que ellos también modifiquen los estados, eso, y podamos tener un mejor seguimiento." Rules per status and days in that status, as in the P10 table of docs/product-roadmap.md: Por postular 3d, Postulado 7d, Postulado 14d (follow-up message), Sin respuesta 21d, Entrevista the day after the interview date, Prueba técnica 5d (no deadline field exists), Oferta 3d.
- S3 Answers are one tap and update the application status; "Nada todavía"-style answers snooze the question (recordarDesde) instead of asking again the next day. "Ya no me interesa" moves the application to Rechazado (approved by the owner 2026-12-09, keeps history).
- S4 Each answer gives something back: a ready follow-up message (company, role, recruiter) to copy; a feedback-request message after a rejection; a note for the mentor after a bad interview (saved in the interview's feedback); a celebration for an accepted offer.
- S5 Volume: at most 3 reminders shown, most important first (Entrevista, Oferta, Prueba técnica, then the rest), plus "Ver todas (N)".
- S6 Data: applications get `estado_desde` (date the current status was set) and `recordar_desde` (snooze until). The status date is stamped when the status changes (client domain, plus a server fallback when a client sends `estado` without it). Existing rows keep '' and the rules fall back to `fecha`; no data backfill.
- S7 Each answer records a `reminder_answered` activity event (text type, no migration).
- S8 Visuals (approved 2026-12-09): "Pendientes" card at the top of Resumen above "Tu mes"; one quiet "Estás al día" line when nothing is pending; a count on the Resumen tab; each row: status dot in the ECOLOR tone, bold question, muted context line, answer chips (likely answer solid, others outlined; full width on phones); after answering, the row turns into its give-back in place (e.g. message + Copiar), then folds away. Warm wording, never scolding.
- Out of scope (phase 2): "Necesito ayuda" reaching the recruiter (P5), email digest.

## Tasks

| ID | Specs | Route | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | S6 | inline | done | RED 4 (edit.test) → GREEN; migration 0007 (two additive columns); apply-commands db 94/94 incl. 2 new |
| T2 | S2-S5 | inline | done | rules.test + answers.test 31/31 (tests written first, run once with the code: no separate RED run) |
| T3 | S7 | inline | done | RED (missing export) → GREEN, activity db 9/9 |
| T4 | S8 | inline | done (pending visual check) | container tests 6/6 (no separate RED run); shell badge RED → GREEN; unit 957/957 |
| T5 | all | verifier (Risk item 1: migration) | done | no blockers; F1 and F4 fixed (L5) |

Route evidence: one developer, units depend on each other (T2 needs T1's fields, T4 needs T2), so no parallel writer reason; inline.

## Log

- L1 (2026-12-09) User: "vamos con p10, dame una explicacion de que se va a ser general, cual va a ser el diferencial para que los recordatorios se sientan utiles y despues tecnicamente que se va a hacer y donde y por que" → plan approved: "Yes, I like it." Then: "That is okay. You can start with all implementation."
- L2 (2026-12-09) Plan deviation from the explanation: the status date is stamped on the client (applyAppEdit, the single status write path, following the commands convention that derived values are computed client-side) with a server fallback, instead of server-only, so reminders update without a reload.
- L3 (2026-12-09) Rule choices beyond the P10 table (assumptions, to tune): Sin respuesta is final, so the 21-day question lives on Postulado and moves it to Sin respuesta; En revisión asks for news after 7 days; Prueba técnica asks "¿Entregaste?" at 5 days and for the result at 12; Entrevista asks "¿Cómo te fue?" from the day after a dated interview for 6 days, then "¿Te dieron una respuesta?" 7 days after the last interview (or the status change). An accepted or declined offer never asks again (recordarDesde 9999-12-31). A bad interview's note replaces the interview feedback.
- L4 (2026-12-09) Test updates for intended behavior changes: diff-state "app status edit" now carries estadoDesde; state-repository expectedLoad pads the two new fields with '' (hydrate is a golden legacy port, left untouched). schema.db.test had 3 transient 30 s timeouts in one batch, 7/7 alone.
- L5 (2026-12-09) T5 verifier (read-only, unit only): S1, S3-S8 PASS, S2 PARTIAL only by the documented L3 choices; no blockers; migration additive and safe on live rows; round-trip OK on every write path. Fixed: F1 a manual status change now lifts the snooze (RED → GREEN, edit.test), F4 a double tap answers once (container test). Left as known: F2 `today` frozen at mount until reload, F3 server fallback date in UTC for legacy tabs only, F5 legacy apps send '' for the new fields once (harmless). Unit 959/959, typecheck and lint clean.
- L6 (2026-12-09) After F1, apply-commands.db.test.ts filtered with `-t "app.setFields"`: 10 passed (84 skipped), 3m23s. Full-file reruns were killed by machine load (timeouts in unrelated registry tests, then low memory); the full file passed 94/94 before F1.
- L7 (2026-12-09) User: "a nivel visual está muy bueno, me gusta que esté primero, pero roba demasiado protagonismo en esta parte. Me gustaría que sea de base un desplegable cerrado con el número de preguntas o el número de cambios o algo así." Chose option A: "vamos con la A". Done: Pendientes starts closed as one bar (count, the most urgent question, "Responder"; aria-expanded), opens in place with the list; slow dot pulse off for reduced motion; mobile tab badge reads after the label. User also asked what happens without a company name: questions fall back to the role, then "esta postulación"; messages drop "en X" and greet with "Hola,"; now pinned by tests (reminder-copy.test, answers.test). RED observed for the closed bar (7 failing) → GREEN. Unit 963/963, typecheck and lint clean; checked in the browser closed (desktop) and open (mobile).
- L8 (2026-12-09) The dev reload loop the user saw was a corrupted Turbopack dev cache after I force-killed `next dev`; fixed by clearing `.next/dev` (docs/backlog.md B7). Not caused by this feature.
