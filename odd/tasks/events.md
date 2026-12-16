# Events (networking)

Objective: the owner publishes networking events; anyone sees them at `/eventos` and from the landing; admins and members say they go.
Branch: feat/events. Delivery: one commit per task. Runner: `pnpm vitest run --project unit <files>`; `pnpm vitest run --project db <file>` (needs Docker).
Visual source of truth (approved 2026-12-16): `.impeccable/prototypes/eventos.html` + `eventos.js` (untracked).

## Specs

- S1 Owner only loads events: "un calendario con diferentes eventos que, que el owner habilitaría [...] pondría un link al evento, pondría imagen eh, y avisaría si ella irá o no." Agreed as a list of cards by date, not a month grid; past events hide themselves; the image is optional (the date shows big instead).
- S2 Public: "Esto tendría que ser público, ya que no va a ser para únicamente los usuarios". Page `/eventos`, no account needed.
- S3 Attendance: "tanto admins como usuarios [...] puedan desde el panel de ellos, donde van a ver los eventos, decir si van a ir. Así se puede ver a manera pública cuántas personas de la comunidad Somos Deploy van a concurrir". Public sees only the number, never names; nothing at zero.
- S4 Owner mark: "el del owner, que debe ser más marcado especialmente, no sé, una ranita [...] Así a simple vista y después decir, dentro de la tarjeta va a ir Francisca Casas."
- S5 Landing: "un poco más llamativo de ver los eventos a los que participamos o ad networking con la comunidad [...] Que no sea una sección como tal, pero que sí invite a ver a la sección", without taking the spotlight from selling the product. Blue banner between services and questions, hidden with no events; "Eventos" in the header menu.
- S6 "al hacer hover el cursor se empieza a alternar": the whole banner is one steady hit area.
- Assumption: online events show Argentina time.

## Tasks

- T1 [S1 S3] Data (tables `events`, `event_attendance`, migration 0014), actions, image route. Route: inline. Risk: item 2 (owner-only writes), item 1 only adds tables.
- T2 [S1-S6] Owner editor, attend views (admin panel and member tab), public page, landing banner. Route: inline.

## Log

- L1 2026-12-16 Owner approved the prototype: "Perfecto, me encanta. El único error que noto es que al hacer hover el cursor se empieza a alternar [...] Pero fuera de eso, está perfecto."
- 2026-12-16 T1 done in e427a38 (17 unit and 7 db tests green).
- 2026-12-16 T2: seen in Chrome against the local database: owner list, public page, landing banner and member tab, desktop and 390px. The banner's hit area has no gaps at rest (sampled every 20px). Owner editor exercised by script and tests, not looked at.
- 2026-12-16 Change from the prototype: with only the host going, the count is left out ("Va 1 persona" repeated "Va Francisca Casas").
- 2026-12-16 Owner: "desde el panel de un cliente, ¿cómo pongo que voy a ir a un evento? Porque no me aparece ninguna opción". The section sat inside the closed group "Mi desarrollo". It is now its own entry in the side menu and the mobile bar. Admin tabs wrap on phones instead of overflowing. Owner editor seen in Chrome, desktop and 390px.
- Known, from before: at 320px the header and the summary chart are a few pixels too wide.
