# P11 Member tasks

Objective: the member's employability companion (admin, or the owner for her pool) gives the member tasks with a description, an optional deliverable and an optional checklist; the member sees them, ticks steps and delivers; the companion follows along and gets reminders.
Branch: feat/member-tasks. Delivery: ask-on-risk, one commit per task. Runner: `pnpm vitest run --project unit <files>` and `pnpm vitest run --project db <file>` (one file at a time, needs Docker); only touched tests during work, full suite before production.

## Specs

- S1 Who creates: "El que crea la tarea es el reclutador para el miembro". The companion creates a task for one of their members: an admin only for members assigned to them, the owner for any member (same rule as `canManage`). "se le debe mostrar a su cliente, al que le haya creado la tarea".
- S2 What a task has: "tiene que tener una descripción y un entregable opcional. Y también tener la posibilidad de tener un check, o sea, un checklist." Title + description, a flag saying whether a deliverable is expected, and an optional checklist of steps.
- S3 Deliverable: "el entregable tiene que ser algo que el usuario, el cliente mande, digamos. Que puede ser tanto el texto este que vos decís o el link, o no, nada de eso." The member sends one free field (text or a link) when the task asks for it; tasks without a deliverable ask for nothing.
- S4 Checklist shared view: "la checklist tiene que actualizarse tanto para el cliente como para el usuario [...] el cliente marca uno de los pasos del checklist, al acompañante le tiene que aparecer Pepito hizo el paso 1. O no sé, la listita y un tilde." Only the member ticks steps; the companion sees the same list with the ticks.
- S5 Companion edits: "El acompañante no puede marcar la lista, pero sí puede editarla después si quiere, evidentemente. Y bueno, poder borrarla" (CRUD). The companion can edit title, description, deliverable flag and checklist steps, and delete the task. Editing keeps the ticks of steps that stay.
- S6 Member always sees pending tasks: from the client call, "que le aparezcan al usuario siempre las tareas que tiene pendiente". The member marks a task done (sending the deliverable when it asks for one).
- S7 Follow-up reminders: from the client call, "poder hacer el seguimiento, como tenemos las notificaciones inteligentes estas de te postulaste a y tanto, tanto, también hacerlo con estas tareas." Pending tasks show in Pendientes and the daily email (P10).
- Assumption (not asked by the owner, to confirm): no due date in this first version.

## Tasks

- T1 [S1 S2 S5] Data (table `member_tasks`, migration 0011) + companion CRUD on the member's page `/app/admin/usuarios/[id]`, showing ticks and deliverable read-only. Route: inline. Status: done in e088245 (unit 9/9, staff-task-actions db 5/5, migrate-on-start db 3/3, tsc + eslint clean). Risk: item 2 (permissions on server actions, covered by db tests).
- T2 [S3 S4 S6] Member side: pending tasks always visible on Resumen; tick steps, send the deliverable, mark done (and reopen). Route: inline. Status: done (unit: member-tasks + summary + app-shell 94/94, member-task-actions db 4/4, tsc + eslint clean). Risk: item 2 (member actions check task ownership from the session).
- T3 [S7] Reminders: pending tasks in Pendientes and in the daily email. Route: inline. Status: pending.

## Log

- L1 2026-12-11 owner: "Con P11. El que crea la tarea es el reclutador para el miembro, digamos. O sea, es una tarea que él tiene que hacer, ya sea hablar a X cantidad de personas, em, crearse algo, o sea, tiene que tener una descripción y un entregable opcional. Y también tener la posibilidad de tener un check, o sea, un checklist. ¿Se entiende a lo que voy? O sea, el recruiter o el acompañante, como se le dice, de empleabilidad, crea esta tarea y se le debe mostrar a su cliente, al que le haya creado la tarea."
- L2 2026-12-11 owner: "Claro, el entregable tiene que ser algo que el usuario, el cliente mande, digamos. Que puede ser tanto el texto este que vos decís o el link, o no, nada de eso. Y la checklist tiene que actualizarse tanto para el cliente como para el usuario, ¿eh? O sea, para el acompañante como para el cliente. Eso lo ocurre. el cliente marca uno de los pasos del checklist, al acompañante le tiene que aparecer Pepito hizo el paso 1. O no sé, la listita y un tilde. El acompañante no puede marcar la lista, pero sí puede editarla después si quiere, evidentemente. Y bueno, poder borrarla es un puto crudo." (read as "poder borrarla, es un CRUD")
- L3 Plan: reuse the follow-up pattern (server actions re-check the role, member id from the session), Pendientes and the P10 digest for T3. Next: T1.
- L4 2026-12-11 T1 done (e088245): table member_tasks (migration 0011, additive), staff actions create/update/delete re-check isMemberInScope; edit keeps ticks by step id; panel "Tareas" on the member page. Next: T2 member side.
- L5 2026-12-11 T2 done: member actions loadMyTasks / tickMyTaskStep / completeMyTask / reopenMyTask (owner check from the session, deliverable required only when the task asks); "Tus tareas" on Resumen above Pendientes, shown even with no applications (found while wiring: the slot sat inside the totalApps branch). Next: T3 reminders.
