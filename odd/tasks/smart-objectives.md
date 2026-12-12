# P12 SMART objectives redone with the client's criteria

Objective: keep the SMART method faithful but make writing an objective light (one clause at a time, most fields suggested), with the client's base variables, extra variables each admin adds for their own members, and a radar ("rombo") chart.
Branch: feat/p12-smart-objectives. Delivery: ask-on-risk, one commit per task. Runner: `pnpm vitest run --project unit <files>` and `pnpm vitest run --project db <file>` (one file at a time, needs Docker); only touched tests during work, full suite before production.

## Specs

- S1 Base variables for every admin's members: "Te paso las variables que la clienta quiere que tengan todos los admins de base." The list, verbatim:
  "Networking estratégico / Investigación de empresas del rubro / Investigación de puestos / Investigación de plataformas de empleo / Postulaciones (directas, LinkedIn, plataformas) / Participación en comunidades / publicaciones en LinkedIn (mín. 3x semana) / Gestión del tiempo y rutina / Mejora continua / Entrevistas (preparación y feedback) / Actualización profesional".
  Today 7 exist; "Red de contactos" becomes "Networking estratégico" (objectives already linked to the old name keep their link), "(mín. 3x semana)" is added, "Gestión del tiempo y rutina" and "Mejora continua" are new.
- S2 Extra variables per admin: "tienen que poder cargar estas variables" and "las variables solamente valen para los clientes de cada admin, no para todos." An admin adds and removes their own variables; only their members see them, next to the base ones. Assumption: the owner's list applies to the owner's own pool (members with no admin). A custom variable has no automatic indicators: it is an area to link objectives to and an axis of the chart.
- S3 SMART faithful but friendly: "hacerlo fiel a lo que es Smart, pero hacerlo más friendly para el usuario"; from the client call: "buscar la manera de que sea más friendly con el usuario, para que no sea tan pesado cargar em, cada una de las cláusulas de Smart". One clause at a time (S, M, A, R, T) with the letters visibly lighting up as they are filled; the deadline comes from the period, the indicator is suggested from the variable, A and R offer common answers as chips with free text optional.
- S4 Radar chart: "Y agregarle el gráfico de rombo con el Smart." One axis per variable in use, showing the share of its objectives done.

## Tasks

- T1 [S1] Base variables: rename, add the two new ones (indicators from objectives linked to them), keep old links. Route: inline. Status: done 8c2cd0c (RED 17 failing, then unit plan + state + app-shell + registries 320/320, tsc + eslint clean). Risk: item 1 (hydrate rewrites saved variable names; covered by state.test).
- T2 [S2] Admin variables: table + migration, staff actions scoped like member tasks, admin UI, member sees them in their variable list. Route: inline. Status: done 6ca84bd (unit 186/186, coach-variable-actions db 4/4, migrate-on-start db 3/3, tsc + eslint clean). Risk: item 2 (whose list comes from the session; covered by db tests). Migration 0012 is additive.
- T3 [S3] Guided SMART editor. Route: inline. Status: done 7480dea (smart domain 6/6, app-shell 51/51). Risk: none (UI only; old fields kept).
- T4 [S4] Radar chart on the Plan tab. Route: inline. Status: done 7480dea, same commit as T3 (radar 2/2, smart-radar 3/3, app-shell 51/51; touched unit 353/353). Risk: none. Visual check in a browser still pending (dev server not running).

## Log

- L1 2026-12-12 owner: "Vamos con P12. Te paso las variables que la clienta quiere que tengan todos los admins de base. Acuérdate que tienen que poder cargar estas variables, que no entiendo por qué, digamos. O sea, yo no termino de entender por qué cargarías variables. Entonces, si podemos explorar esto de qué es Smart y, bueno, buscar cómo hacer más friendly el subir tantas labels y tanto texto, porque la realidad es que yo siento que esto no lo van a usar, pero ella no lo entiende y no está en una perspectiva de querer cambiar ni la metodología ni de sacar Smart, entonces hay que mantenerlo, hacerlo fiel a lo que es Smart, pero hacerlo más friendly para el usuario." (variables pasted, see S1)
- L2 2026-12-12 owner: "No, las variables solamente valen para los clientes de cada admin, no para todos."
- L3 Exploration: variables live in `src/features/plan/domain/indicators.ts` (VARS); objectives link to a variable by its name (`Objetivo.variable`), as does `Tiempo.actividad`. The SMART fields already exist (`valor`, `adapt`, `recursos`, `indicador`, `tipoInd`, `plazo`) hidden under "Más detalle (método SMART)". Registries `tiempos` and `revisiones` exist in state but no member tab renders them, so the two new variables measure through their linked objectives (like "Actualización profesional"). Next: T1.
- L4 2026-12-12 T1 done (8c2cd0c). Legacy goldens kept as the baseline; `plan/domain/__fixtures__/client-vars.ts` reads them as they are now. RDD is off for this clone (clone-local), so no native review. Next: T2.
- L5 2026-12-12 Found while building T3: the program already uses the psychology (ACT) SMART, not the corporate one: S Específico, M Con sentido, A Adaptativo, R Realista, T Plazo (`registries.ts` field labels). The guided editor follows it. Told the owner the earlier explanation (Medible/Alcanzable/Relevante) was wrong.
- L6 2026-12-12 T2-T4 done. Assumption to confirm: the radar has one axis per area (variable) with the share of objectives done in the period; "gráfico de rombo con el Smart" could also mean one axis per SMART letter. Chip suggestions (values, adaptive, realistic) are placeholders for the client to review. Next: owner tries it locally; full suite and push only when approved.
