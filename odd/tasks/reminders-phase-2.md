Objective: P10 phase 2: help answers in Pendientes reach the member's recruiter (part 1), then a daily email digest of pending questions (part 2).
Branch: feat/reminders-help. Delivery: ask-on-risk. Test runner: pnpm vitest (`--project unit`; `--project db <file>` needs Docker, run filtered with -t).

## Specs

- S1 Help answers (approved plan, 2026-12-10): "Necesito ayuda" on the technical-test question; "Ayudame a negociar" on the offer question; after a bad interview the member can ask to prepare the next one. Assumption: the bad-interview help is a second button "Guardar y pedir ayuda" in the existing note give-back (no fifth chip), and the note travels with the request.
- S2 A help answer reaches "Para contactar" of the member's recruiter with the reason (e.g. "Pidió ayuda con la prueba técnica de Globant"), listed first even when the member is on track. It stays until someone logs "Lo contacté" after the request.
- S3 The request is a `member_notes` row with kind `help`, written by the member; Seguimiento shows it with a "Pidió ayuda" chip. No migration (kind is a free varchar). Staff still cannot create `help` notes; members still never read notes.
- S4 After a help answer the member sees in place that their mentor was told ("Le avisamos a tu mentor…"), warm wording.
- S5 (part 2) One email per day at most, only with pending questions, link to Pendientes, unsubscribe link, sent through the existing SMTP sender. Detail (2026-12-11): Hostinger cron (hPanel) calls a protected route once a day (`CRON_SECRET` bearer). Members only (allowlist role `member` with an account). An email goes only when at least one pending question was not in the last email the member got (decision L6). Questions use the same rules and copy as Pendientes; "today" is Buenos Aires. Unsubscribe is a signed link (confirm page, POST) plus List-Unsubscribe headers. New table `reminder_emails` (migration 0009, new table only).

## Tasks

| ID | Specs | Route | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | S1, S3, S4 | inline | done | RED (help.test missing module, answers 2 failing, container import) → GREEN |
| T2 | S2, S3 | inline | done | RED reach-out 2 + panel 1, Seguimiento chip 1 → GREEN; db note-actions 12/12 |
| T3 | S5 | inline | done | a705836; RED (3 missing modules) → GREEN unit 70/70 + routes 5/5, db digest-service 4/4, schema 7/7 |

Route evidence: one developer, T2 needs T1's help rows, so no parallel writer reason; inline.

## Log

- L1 (2026-12-10) User: "Sí, me parece perfecto que arranquemos con esto. Sí, vamos con la parte 1 y la parte 2 la hacemos seguida, digamos." (approving the plan: part 1 help answers to the recruiter, part 2 email digest after checking Hostinger cron).
- L2 (2026-12-10) T1+T2 implemented. Help answers: test "Necesito ayuda" (snooze 2d), offer "Ayudame a negociar" (snooze 3d), bad-interview note gets "Guardar y pedir ayuda" (allowed with an empty note; feedback is only written when the note has text). The server writes the request text from the topic (`validateHelpRequest`), never the caller's text whole; member id comes from the session. If the request fails the row says "No pudimos avisarle a tu mentor". Para contactar: help after the last contact lists the member first, whatever their health. Checks: unit reminders + follow-up 68/68, db note-actions 12/12, typecheck and lint clean.
- L3 (2026-12-10) User: "acordate de correr solo los test de las cosas que tocaste" (stopped a full unit run). Only the touched features' tests run from now on.
- L4 (2026-12-10) Independent verifier (Risk item 2, read-only): S1-S4 PASS, no blockers; unit 68/68, typecheck clean. Probes added as tests (note at the limit, `help` rejected for staff, help inside the contact snooze); follow-up domain 13/13. Left as known: no de-duplication of repeated help requests (only noise in the member's own Seguimiento), no retry after a failed request.
- L5 (2026-12-11) User: "Sí, tiene cron jobs." (Hostinger plan has Cron Jobs; T3 unblocked.)
- L6 (2026-12-11) User: "si vamos con eso" (accepting: send only when a question appears that was not in the last email, never more than one per day). hPanel steps after deploy: `CRON_SECRET` env var + the daily cron command.
- L7 (2026-12-11) T3 implemented in a705836: `reminder_emails` (0009, new table), `planDigest` (new question vs last email, one a day, unsubscribe), `runReminderDigest` (members with an account, per-member failure isolation, row written after the send), POST `/api/cron/reminders-digest` (bearer `CRON_SECRET`, 32+ chars), `/api/reminders/unsubscribe` (GET asks, POST unsubscribes; HMAC with BETTER_AUTH_SECRET; List-Unsubscribe one-click). Risk: item 2. RDD off for this clone (clone_local), no native review; independent verifier launched. Known: no way to re-subscribe yet.
- L8 (2026-12-11) Independent verifier (Risk item 2, read-only): S5 PASS, no blockers; unit reminders 68/68, typecheck clean, db digest-service 4/4. Known, non-blocking: a send that succeeds with a failed row write repeats the next day; two overlapping cron runs could both send (no lock). Next: owner decides push; after deploy, hPanel `CRON_SECRET` + daily cron.
