# Member profiles ("Comunidad")

Objective: members and staff can publish a short profile and find each other by what they can help with.
Branch: feat/member-profiles. Delivery: one commit per task. Runner: `pnpm vitest run --project unit <files>`; `pnpm vitest run --project db <file>` (needs Docker).
Visual source of truth (approved 2026-12-16): `.impeccable/prototypes/perfiles.html` + `perfiles.js` (untracked).

## Specs

- S1 List: who, what they help with (in their words), photo. Text search. The host (owner) is first, with the frog when there is no photo.
- S2 "Se ve muy IA los personajes fallback y en general todas las pestañas": no stand-in for a missing photo, no cards, no colored boxes. Without a photo the name is set very large on the profile.
- S3 Opt-in: nothing shows until the person publishes; they can hide it again without losing it. Only people with an account see profiles. CV, email and applications are never shown.
- S4 The editor is the profile page with its texts open to write on. Name and occupation come from the CV; only those two are required.
- S5 "en lugar de persona en el side bar que diga comunidad": the entry is "Comunidad".
- S6 "Hay paginacion o carga todos los perfiles de una?": pages of 20 with "Ver más"; the search runs on the server, over everyone.
- Assumption: on phones the bar has no room for a sixth slot, so "Comunidad" opens a menu with "Personas" and "Eventos".
- Assumption: someone removed from the allowlist stops being listed.

## Tasks

- T1 [S1 S3 S6] Data (table `member_profiles`, migration 0015), actions, photo route. Route: inline. Risk: item 2 (who can read and write profiles).
- T2 [S1-S6] List, profile, editor, navigation, privacy policy. Route: inline.

## Log

- L1 2026-12-16 Owner: "Bien, vamos con esto de los perfiles y sí, vamos con esto."
- 2026-12-16 Owner on v2 of the prototype: "Bien me gusta, pero en lugar de persona en el side bar que diga comunidad"
- 2026-12-16 T1 done in eec1a33 (8 db tests green).
- 2026-12-16 T2: seen in Chrome against the local database (23 invented people): list, "Ver más", search without accents, profile with and without photo, publishing with a photo, host with the frog, desktop and 390px, light and dark. The photo route answers 404 without a session (curl).
- No independent review was run.
