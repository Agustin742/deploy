# Feature: Admin metrics + activity events + privacy policy

Owner-only metrics on what users do (counts and categories, never free text), backed by existing rows plus a new `activity_events` table; plus a privacy policy page.
Branch `feat/admin-metrics` · delivery `ask-on-risk` · runner Vitest (`pnpm vitest run --project unit|db <file>`, db needs Docker).

## Specs

- **S1 Activity events from the first version.** User: "hacer de todo lo que ya tenemos más eh, la subida de CV, logins, informes generados en el tiempo". Record per user with a timestamp:
  - `login`: every new session (Better Auth `session.create.after`). Recording must never block sign-in.
  - `cv_upload`: a CV file read successfully in the CV tab (not typing in the CV textarea). Client cannot record events for another user; only this type is accepted from the client.
  - `report_saved`: an application's report goes from empty to non-empty (`app.setFields`, `app.create`). Assumption: reports are pasted from an external AI; there is no in-app generation.
  - New table + migration per CLAUDE.md (`pnpm db:generate`, commit `drizzle/` + `migrations.generated.ts`).
- **S2 Owner metrics view.** User: "quiero que sea capaz de ver todas las métricas de que hacen sus usuarios. Desde cuántos currículos suben, por dónde más mandan currículum, todo lo que hagan. Obviamente sin la información clave". Proposal accepted 2026-12-07:
  - `/app/admin` gets tabs **Accesos** (existing) and **Métricas**.
  - Métricas: program totals (registered, invited never signed in, active 7/30 days, logins, CV uploads, reports saved, applications), applications by source (`fuente`) and by status, and a per-user table with last activity, applications, weekly goal vs actual, days since last activity.
  - `/app/admin/usuarios/[id]`: one user's funnel, sources, weekly evolution, interviews by stage, Plan objectives by status, events over time, onboarding (CV loaded, headline, goal, career base, personal brand, modules), daily search days, registries counts.
  - Never shown: CV text, job descriptions, notes, comments, interview answers, recruiter/contact data, session IP/user agent.
  - Owner-only: `requireOwnerSession()` or not-found.
- **S3 Privacy policy.** User: "lo de la política sí hay que hacerlo". Public page linked from the footer, stating the owner can see activity metrics. Controller: Francisca Casas, fcasas@somosdeploy.com, Argentina (L10).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1 | inline | done | c14d3f5; db: activity 7, auth 9, apply-commands 92, schema 7 |
| T2 | S2 (read model + aggregation) | inline | done | ca27ba2; RED observed (missing modules), unit 9, db metrics-repository 3 |
| T3 | S2 (UI: tabs, Métricas, user detail) | inline | done, visual check pending | ca27ba2; views 4 tests, unit suite 766, build ok |
| T4 | S3 | inline | done | 8decab0; legal tests 3, unit 785, build ok, /privacidad 200 |

## Log

- L1 2026-12-07 user: "Vamos ahora con la parte de administración. Me gustaría que la que tiene el usuario de owner, que es la clienta, tenga más herramientas para poder hacer seguimiento de sus clientes. O sea, quiero que sea capaz de ver todas las métricas de que hacen sus usuarios. Desde cuántos currículos suben, por dónde más mandan currículum, todo lo que hagan. Obviamente sin la información clave, ¿no? Cosas de USB y eso. Entonces, quiero saber qué se parametrizaría y bajo qué vista lo haríamos."
- L2 2026-12-07 user: "Fíjate que podemos hacer activity events desde la primera. Entonces, no, hacer de todo lo que ya tenemos más eh, la subida de CV, logins, informes generados en el tiempo. Porque la verdad es que no es tan grande el cambio y se puede. Y bueno, lo de la política sí hay que hacerlo."
- L3 Exploration: sync is a command diff (`applyCommandBatch`, one transaction, handlers get only new values); CV text reaches the server via `profile.setFields` both on upload and on typing, so `cv_upload` comes from a dedicated server action; no report generation exists in-app; no tabs component and no shared chart component.
- L4 Forecast ~900 authored lines across T1-T3; native review per work-unit commit (RDD).
- L5 2026-12-07 T1 RED not cleanly observed: Docker was off, so the first run failed at startup, not on assertions. Tests pass after the change.
- L6 2026-12-07 Reused helpers: `sourceCounts`, `stateCounts`, `responseRate` (summary) and `isSent` (plan) were extracted so the admin numbers match each member's Resumen; the monthly chart moved to `src/shared/ui/count-chart.tsx` and `chartScale` to `src/shared/lib/chart-scale.ts`.
- L7 2026-12-07 Visual check not done: port 3000 is taken by another process answering 500, the dev server started on 3001, and the magic link flow is tied to the configured auth URL. RDD is off in this clone (clone_local), so no native review. Not pushed.
- L8 2026-12-07 user: "Bien, ahora dale una pasada con Impeccable a esa pantalla, porque la verdad que no siento que se vea como un dashboard donde la clienta pueda ver realmente los avances de sus clientes, o sea, de sus usuarios. Entonces, la idea es que sea mucho más visual y más fácil de entender en qué estado está cada uno de sus postulantes."
- L9 2026-12-07 e9136b9: health per member (on track / attention / inactive with reason: never back, >14 days, 7-14 days, no applications after a week, below half the monthly pace), five application stages as stacked bars, goal meter with even-pace tick, roster filters `?ver=atencion|inactivos`, weekly group volume; member detail gets the same status block. Visual check done with seeded local demo members (`demo-*@example.test`, local DB only). Unit 782, db metrics 3, lint, build ok. Not pushed.
- L10 2026-12-07 user: "El nombre de la clienta es Francisca Casas. El contacto es fcasas@somosdeploy.com El país de residencia es Argentina."
- L11 2026-12-07 8decab0: /privacidad covers Ley 25.326 art. 6 items; deadlines verified on argentina.gob.ar (art. 14: 10 calendar days, free every 6 months; art. 16: 5 business days); AAIP legend from Res. 14/2018 art. 3 (Boletín Oficial). Links in landing footer, app footer and /ingresar. Found pre-existing hydration mismatch in shared BrandMark (`loading` lazy vs eager) on pages using PageHeader; possibly related to B7.
