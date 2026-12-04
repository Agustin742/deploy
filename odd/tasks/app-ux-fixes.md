# App UX fixes after owner review

Objective: fix the visual defects the owner found in the signed-in app, then redesign Plan and Búsqueda diaria.
Branch: fix/app-ux-review. Delivery: ask-on-risk. Test runner: vitest (`pnpm exec vitest run`).

## Specs

- S1 Summary goal input: no number spinners. User: "tenés la opción de subir y bajar los números en ese pequeño label que queda horrible... La gente va a ir y va a escribir un número. Ya de por sí el label es muy chiquito."
- S2 Dropdowns match the app style when opened. User: "los desplegables mantienen la estética del HTML base, lo cual queda súper, súper feo. Siempre que haces un desplegable, lo tenés que adaptar al estilo de la página."
- S3 Plan goal form fields aligned, no orphan last field. User: "el último label, está abajo del todo, lo cual no queda bien... están todos desfasados... Van en un zigzag raro... no los centraste a todos bien."
- S4 Plan restructured so a user understands it. User: "hay objetivos, hay metas, pero no me termina de quedar claro nada. Hay que reestructurarlo para que se entienda qué es lo que se está haciendo ahí."
- S5 Mi CV uses the space well. User: "Al estar toda la parte de cargar el CV a la izquierda y solamente una partecita de botones a la derecha, el espacio no está bien optimizado, queda raro."
- S6 Búsqueda diaria more dynamic and intuitive than a big table. User: "está desaprovechado el concepto de cómo podemos ir marcando en un calendario qué hicimos... no sea solamente una tabla grande para ir marcando cosas... tiene que ser más dinámica."

### Approved direction (L4)

- S4 Plan, three steps top to bottom: (1) "Tu foco": Semana / Mes switch at the top, pick up to the existing max of focus areas as chips (replaces the two separate sections and the 8-checkbox list); (2) "Tus objetivos": one short form: what you will do, how many times (target), by when (auto). The rest of SMART (M, A, R, priority, indicator type) folded under "Más detalle"; (3) "Cómo vas": each objective is a card with a progress bar and a 3-step status control Pendiente → En curso → Hecho (the "+1" counter was replaced because it needs a DB column/migration). "Propuestas a validar" leaves the main flow.
- S6 Búsqueda diaria starts from "Hoy": each platform is a large card, tap marks it reviewed today, with a button to open the page; counter "N de M hoy" and streak of consecutive days. Below, the month as a calendar with one square per day, intensity by how many platforms were reviewed; tapping a day shows and edits that day's checks. Platform add/edit/remove/reset folded in "Editar mis páginas". No data model change: same `state.checks[month][platformId] = days[]`.

## Tasks

- [x] U1 (S1, S2, S3) number spinners off, custom listbox Select everywhere, aligned field grid — inline — commit: see git log (fix(app): ...)
- [x] U2 (S5) CV layout — inline — same commit
- [x] U3 (S4, S3 orphan field) Plan restructure — inline (parent) — commit: refactor(plan)
- [x] U4 (S6) Búsqueda diaria redesign — delegated writer (Writer trigger (a): runs in parallel with U3, disjoint surface src/features/daily-search/**), parent layout pass — commit: refactor(daily-search)

## Log

- L1 (2026-12-04) Owner review after first admin access, verbatim excerpts in S1-S6. Also: "Es estúpida la cantidad de pelotudeces que dejaste sueldas".
- L2 Dev mode (`next dev`) reload loop on /ingresar and /app/admin (HMR "building/built" after each request); production `next build && next start` is stable. Root cause not found yet.
- L3 U1+U2: custom Select (src/shared/ui/select.tsx, APG select-only combobox, portal list) replaces every native select; number spinners hidden; fieldLabel bottom-aligned; CV split into "Tu CV" (left) and perfil/skills/backup (right). Checks: vitest 65 files / 890 tests pass, typecheck and lint clean, browser 1280 prod build: listbox, CV and plan form checked. The orphan "Estado" field stays for U3.
- L4 (2026-12-04) Owner approved U1/U2 and both directions: "Sí, sí, avanzá con eso. Lo que hiciste hasta ahora está aprobado. Me gusta, entendiste perfectamente lo que quería ir. Mándale." Told the owner the +1 becomes a 3-step status control (no migration before deploy).
- L5 U3: Plan is Semana/Mes switch + 3 numbered steps (focus cards with aria-pressed, objective cards with 3 core fields, 3-step status + bar, SMART detail folded, "Cómo vas" with done count and compact board), optional modules folded at the bottom; objectives listed per planned week/month; new monthly objectives take the planned month (CreateOptions.planMonth). U4: writer built Hoy cards, streak, calendar and "Editar mis páginas"; parent pass made cards single-line, calendar a 21rem side column, single "Hoy" heading. Checks: vitest 65 files / 900 tests, typecheck, lint clean; prod build checked at 1280 and 360 (no horizontal overflow). Not done: dev-mode reload loop root cause (L2).
