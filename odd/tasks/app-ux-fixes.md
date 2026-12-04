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

## Tasks

- [x] U1 (S1, S2, S3) number spinners off, custom listbox Select everywhere, aligned field grid — inline — commit: see git log (fix(app): ...)
- [x] U2 (S5) CV layout — inline — same commit
- [ ] U3 (S4) Plan restructure — needs owner approval of the direction — pending
- [ ] U4 (S6) Búsqueda diaria redesign — needs owner approval of the direction — pending

## Log

- L1 (2026-12-04) Owner review after first admin access, verbatim excerpts in S1-S6. Also: "Es estúpida la cantidad de pelotudeces que dejaste sueldas".
- L2 Dev mode (`next dev`) reload loop on /ingresar and /app/admin (HMR "building/built" after each request); production `next build && next start` is stable. Root cause not found yet.
- L3 U1+U2: custom Select (src/shared/ui/select.tsx, APG select-only combobox, portal list) replaces every native select; number spinners hidden; fieldLabel bottom-aligned; CV split into "Tu CV" (left) and perfil/skills/backup (right). Checks: vitest 65 files / 890 tests pass, typecheck and lint clean, browser 1280 prod build: listbox, CV and plan form checked. The orphan "Estado" field stays for U3.
