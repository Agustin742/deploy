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

- T1 [S1] Base variables: rename, add the two new ones (indicators from objectives linked to them), keep old links. Route: inline. Status: pending.
- T2 [S2] Admin variables: table + migration, staff actions scoped like member tasks, admin UI, member sees them in their variable list. Route: inline. Status: pending.
- T3 [S3] Guided SMART editor. Route: inline. Status: pending.
- T4 [S4] Radar chart on the Plan tab. Route: inline. Status: pending.

## Log

- L1 2026-12-12 owner: "Vamos con P12. Te paso las variables que la clienta quiere que tengan todos los admins de base. Acuérdate que tienen que poder cargar estas variables, que no entiendo por qué, digamos. O sea, yo no termino de entender por qué cargarías variables. Entonces, si podemos explorar esto de qué es Smart y, bueno, buscar cómo hacer más friendly el subir tantas labels y tanto texto, porque la realidad es que yo siento que esto no lo van a usar, pero ella no lo entiende y no está en una perspectiva de querer cambiar ni la metodología ni de sacar Smart, entonces hay que mantenerlo, hacerlo fiel a lo que es Smart, pero hacerlo más friendly para el usuario." (variables pasted, see S1)
- L2 2026-12-12 owner: "No, las variables solamente valen para los clientes de cada admin, no para todos."
- L3 Exploration: variables live in `src/features/plan/domain/indicators.ts` (VARS); objectives link to a variable by its name (`Objetivo.variable`), as does `Tiempo.actividad`. The SMART fields already exist (`valor`, `adapt`, `recursos`, `indicador`, `tipoInd`, `plazo`) hidden under "Más detalle (método SMART)". Registries `tiempos` and `revisiones` exist in state but no member tab renders them, so the two new variables measure through their linked objectives (like "Actualización profesional"). Next: T1.
