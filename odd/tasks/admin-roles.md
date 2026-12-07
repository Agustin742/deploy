Objective: owner / admin / member roles. Owners enable admins and members; each admin enables and follows only their own members; owners see everyone and the admins' activity.
Branch: feat/admin-roles. Delivery: ask-on-risk. Test runner: pnpm vitest (unit; db needs Docker).

## Specs

- S1 Roles. "el role owner es el superior a todos, el que habilita admin, deshabilita, habilita usuarios. Después habrá el role admin, que podrá habilitar también usuarios y podrá ver solamente las métricas de sus usuarios. Y bueno, el role owner tiene la posibilidad de ver también las cosas de los otros admin."
  - Owner stays defined by `OWNER_EMAILS`. Admin and member are rows in `allowed_emails` with a new `role` column.
  - Assumption: an admin cannot create, remove or change admins, and can remove only their own members.
- S2 Ownership. A member belongs to whoever enabled them; the owner can reassign them to another admin. Existing members belong to the owner. User: "Sí, me sirve así, vamos con eso."
  - New column `mentor_email`; null means the owner pool.
  - Removing an admin moves their members to the owner pool, so nobody is orphaned.
- S3 Panel access. "que estos admin también tengan acceso a habilitar más gente y al panel dashboard."
  - Admins see the Accesos tab (their members only) and the Métricas tab (their members only).
  - The app menu link shows for owners and admins.
- S4 Owner view. "la clienta debe poder seguir viendo sus propios mentores, o sea, los que ellos están guiando, y la actividad de los otros admin."
  - Owner Métricas shows every member with their mentor, a mentor filter, and an Admins section per admin: members count, members active in 7 days, last seen, logins in 30 days.
  - Only counts, never content (as in admin-metrics S2).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1, S2 | inline | done | bbc5a58; role unit 4, repository db 6 |
| T2 | S1, S2, S3 | inline | done | 4b9358f; RED observed (5 failing), actions db 5, UI 5 |
| T3 | S3, S4 | inline | done | 99cf089; RED observed (team unit, repository db 6), views 32, unit 801, lint and build ok |
| T5 | S3, S4 | inline | done | 23fe86b, 997f066; menu label, Accesos redesign, Métricas team sidebar; unit 804, lint and build ok |
| T4 | S1-S4 | odd-verify (high risk: migration, permissions) | done | S1-S4 and migration PASS, no blockers; probes added in the latest test commit |

## Log

- L1 2026-12-07 user: "Bien, lo que quiero hacer ahora es que la clienta, la owner, pueda habilitar a otros para que sean admin. Esto va a requerir una migración potente, me parece. Y que estos admin también tengan acceso a habilitar más gente y al panel dashboard. A su vez, la clienta debe poder seguir viendo sus propios mentores, o sea, los que ellos están guiando, y la actividad de los otros admin. O sea, el role owner es el superior a todos, el que habilita admin, deshabilita, habilita usuarios. Después habrá el role admin, que podrá habilitar también usuarios y podrá ver solamente las métricas de sus usuarios. Y bueno, el role owner tiene la posibilidad de ver también las cosas de los otros admin."
- L2 2026-12-07: I proposed that a member belongs to whoever enabled them, with the owner able to reassign, and existing members going to the owner. User: "Sí, me sirve así, vamos con eso."
- L3 Migration is additive: two columns on `allowed_emails`, no data moved. RDD is off for this clone.
- L4 T1-T3 done. Local migration applied on dev start. Screenshots of owner and admin views of Métricas and Accesos match S1-S4. Demo admin paula.mentora@example.test exists in the local DB only.
- L5 Independent verifier: S1-S4 PASS, migration PASS, no blockers. Its probes are now regression tests (admin actions db 7, metrics repository db 7, team unit 4).
- L6 2026-12-07 user: "ahí hay que hacer tres cambios... cuando abrís el menú en el navbar... dice acceso, pero debería decir panel de administración... hacer mejor la vista de los accesos... darle un retoque con impeccable... del menú de las métricas... cards... cuando tengamos 10 administradores va a ser muy largo. Se me ocurre que sea eh, un sidebar."
- L7 T5: the menu now says "Panel de administración". Accesos has an inline add bar with a Usuario/Admin switch, divided lists, search past 6 entries and "Ver métricas" per admin. Métricas has a sticky team sidebar (a disclosure on narrow screens) and a strip for the chosen admin. Mobile capture is inconclusive: headless Chrome has a ~500px minimum.
