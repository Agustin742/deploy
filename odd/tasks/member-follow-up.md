Objective: recruiters (owner and admins) get told which of their members to reach out to (P5) and keep private notes about each member (P6). See docs/product-roadmap.md.
Branch: feat/member-follow-up. Delivery: ask-on-risk. Test runner: pnpm vitest (unit; db needs Docker).

## Specs

- S1 Inactive-client alert (roadmap P5). Roadmap: "activity events already exist; after X days without activity the client's recruiter is notified to reach out."
  - Reuse the existing member health (`healthOf`): a member needs a reach-out when their health is not "En ritmo".
  - Logging a contact (S2) clears the member from the list for 7 days (assumption, `CONTACT_SNOOZE_DAYS`).
  - Shown first on Métricas as "Para contactar": name, reason, last contact. Admins see their own members; the owner sees the members of the current mentor filter.
  - Assumption: in-app only. Email alerts need a scheduled job, out of scope.
- S2 Recruiter private notes (roadmap P6). Roadmap: "Recruiter private notes per client, so follow-up does not depend on memory and a client can be handed to another recruiter."
  - New table `member_notes` (additive migration): member, author email, kind (`note` or `contact`), text, date.
  - Shown on the member page as "Seguimiento": add a note, optionally marked "Lo contacté"; list newest first with author and date.
  - Who: the owner for any member; an admin only for members they follow. Members never see notes. The author or an owner may delete a note.
- S3 Screenshots for the owner when done. User: "sacales capturas cuando termines así lo puedo ver".

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S2 | inline | done | 30032ba, d9eeb25; RED observed (module missing), note actions db 7, notes UI 4 |
| T2 | S1 | inline | done | a2c7983; RED observed (module missing), reach-out unit 3, panel UI 2; unit 814, lint, typecheck ok |
| T3 | S1-S2 | odd-verify (high risk: item 1 migration, item 2 permissions) | done | S1 PASS, S2 PASS after d9ed7e0 (blocker: 0004 embedded with CRLF, fixed; 2 probes added) |
| T4 | S3 | inline | done | 4 screenshots as admin paula.mentora (local demo data), sent to the owner |

## Log

- L1 (2026-12-08) User: "Dale, sacales capturas cuando termines así lo puedo ver" (accepting "¿Arrancamos con P5 + P6?").
- L2 (2026-12-08) Note times are formatted in America/Argentina/Buenos_Aires: the server renders first, a machine zone would differ from the browser (d9eeb25).
- L3 (2026-12-08) Local check as admin: a contact note removed Diego Torres from "Para contactar"; no horizontal overflow at the narrowest window.
- L4 (2026-12-08) Verifier: S1 PASS; S2 blocker was migration 0004 re-embedded with CRLF by db:generate on Windows (B10). Fixed in d9ed7e0; production unaffected (migrator compares dates, not hashes). Not pushed: deploying is the owner's call.
- L5 (2026-12-08) User: "No me terminan de convencer estéticamente ni en el lugar... roban demasiado lugar a las métricas en sí." Chose "Franja compacta" for Para contactar (e13490d, 3 chips then +N) and "Colapsado" for Seguimiento (one-line summary, opens on demand).
- L6 (2026-12-08) User approved the layout and asked to deploy ("Si"). db tests (migrate-on-start, schema, note-actions, metrics-repository) passed; main fast-forwarded to cbf57aa and pushed. /api/health stayed {"migrations":{"state":"ok"}} for 7 minutes after the push.
