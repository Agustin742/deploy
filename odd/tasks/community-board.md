# Community board ("Corcho")

Objective: a corkboard inside Comunidad where members pin short notes and each note leads to its author's profile.
Status: built in the app on branch `feat/community-board` (from `9c377d3`), published to main on 2026-12-22 with the owner's OK. Tests: `pnpm vitest run --project unit src/features/community`; db tests one file at a time.
Prototype: `.impeccable/prototypes/corcho.html` + `corcho.css` + `corcho.js` (untracked). Views by hash: `#corcho,light`, `admin`, `vacio`, `sinperfil`, `escribir`, `actividad`, `despegar`.

## Specs

- S1 A corkboard, not a blog wall: "vos lo pensás como si fuese un blog [...] Y yo no lo pienso tan así"; people share "diferentes actividades o logros o cosas y que ahí puedan visualizar su perfil".
- S2 Achievements come from using the app and are pinned only if the person says yes; anyone can also pin their own note.
- S3 "la posibilidad de que los administradores o la owner puedan también dar actividades, digamos, de compartir ahí ese, en ese muro". Everyone in the community sees them.
- S4 Each person takes down their own notes; admins and the owner can take down any.
- S5 "primero hacer un prototipo, utilizar Impeccable y [...] vamos iterando sobre ese prototipo antes de integrarlo completamente a la aplicación en funcionalidad".
- Avoid: a feed with posts and reply threads (rejected 2026-12-16: "demasiado linkedin").
- S6 Achievements and tips that came off by themselves are told on the author's profile, "Pasó por el corcho" ("te dije que me gustó").
- S7 Order: team posters on top (one per person, stacked, newest in front), up to 2 help notes nobody answered (oldest first), then newest first; never by cheers. 20 notes, then "Ver más". 3 live notes per member; the team has no limit.
- S8 A note comes off by itself: plan (or poster to join) when its date passes; help when solved or after 14 days; achievement 30; tip 60; poster 7.
- S9 Only people with a published profile pin or answer; everyone with an account looks. Hidden profiles and people without access take their notes and answers with them.
- S10 Helping needs words. They are read only by who asked and who wrote them, not by the team. The author sees them on the board and is told in the daily email, without the words.
- S11 "Sí, pedimos el contacto": a help note needs a LinkedIn or an email, sent only to its author and to whoever offered a hand.
- S12 The app offers an achievement once (interview or offer, last 14 days), pins it only if the person says yes, and never names the company.
- S13 One answer per person and note. Emails and account ids never reach the browser (except a contact the person chose to leave, S11).

## Tasks

- T1 [S1-S5] Prototype. Inline. Done.
- T2 [S2-S4, S7-S13] Storage, rules and permissions. Inline. Done: 2c8defd (migration 0016, additive). 14 db tests + 23 domain tests.
- T3 [S10] Daily email. Inline. Done: ef3e30c.
- T4 [S1, S6, S7, S9-S12] Screens, privacy policy. Inline. Done: c628cbd and the fix after it.
- T5 Independent verification of T2 (who may read and do what). Delegated: security. Done; one defect, fixed in 8e32626.
- T6 Browser review of the finished screens. Inline. Done: e22b168, b42724a, a1a2752, 46d8748.
- T7 Publish. Owner's OK 2026-12-22: "Adelante, públicalo."

## Log

- L1 2026-12-22 Owner chose the corkboard fed by activity, plus activities from the team (S3), then approved S4 and the community-wide reach: "Va, me gusta, me gusta. Acordate primero hacer un prototipo, utilizar Impeccable".
- 2026-12-22 v1: every kind of note is its own paper and is answered with a gesture, not a comment: photo print (cheer with a frog sticker), notice with strips to tear off (offer help), ruled card ("Me sirvió"), sign-up list (sign your name), team poster (answers pinned on it). No photo: the words take the room, no stand-in. Gestures checked with a script in headless Chrome; seen at 1440 and 390 px, light and dark. Not tried on a real phone.
- Assumptions to confirm: only people with a published profile can pin; tearing a strip tells the author, with no message.
- PRODUCT.md and DESIGN.md do not exist; the Impeccable interview was skipped because the brief was already agreed.
- 2026-12-22 Owner on v1: "Me encanta la estética". Asked how the kind of note is defined and "cada cuánto cambia, qué se muestra primero, qué se muestra después". Rules proposed and accepted ("me parece bien el orden. Sí, sí"): the person picks the kind by intention; order is the activity, up to 2 help notes nobody answered (oldest first), then newest first, never by cheers; a note comes off by itself (activity: when the next is published; plan: when its date passes; help: when solved or 14 days; achievement 30 days; tip 60 days); 20 notes, then "Ver más"; 3 notes per person at a time. Achievements and tips that come off stay on the profile (recommended, read as accepted in the same answer).
- 2026-12-22 Owner: "tenés dos actividades [...] y escribís un comentario en esa actividad, sale la animación doble". Cause: one shared "answering" state for the whole board. Fixed: it belongs to one activity; besides, a new activity now replaces the current one. Also: "¿qué pasa si tengo 20 que se anotaron? [...] Tal vez un modal sería mejor [...] Como si la agarrasen al papel". Done: papers show 4 people or answers; clicking a paper lifts it off the board with everyone in it.
- Open: owner on activities, "solamente pueden tener respuestas. Entonces no sé si sirve o no sirve realmente darle esa opción". Asked which reading is right.
- 2026-12-22 v2 checked with a script in headless Chrome (19 checks). The lifting animation was not checked by the script. v1 kept as `corcho-v1.*`.
- 2026-12-22 Owner on v2: the lifting "no se ve muy bien [...] típica animación de crecer algo"; "¿Qué significa [dar una mano]? ¿Le llega una notificación a quién?"; on activities "¿cómo validás que la gente hizo la actividad solamente escribiendo? [...] tendrían que ser como cosas que escriban los admins o los owners y buscar como interacción humana"; "qué pasa si hay demasiados de admin y owner". On the board history in the profile: "te dije que me gustó" (S6: it stays).
- 2026-12-22 v3. Lifting: the pin comes out and falls, the sheet drops loose, comes at the same size and unfolds; watched frame by frame in Chrome, 52-60 fps on the owner's machine. Helping: tearing a strip asks for one private line; the author gets it on top of the board and in the existing daily email, and both can go on by LinkedIn. Cheering: a frog sticker with the name; the author sees it when they come in, never by email. Activities became team posters: something personal from staff, to be answered or joined, nothing to prove. Many posters: one per staff member, a week each (or until its date), stacked in one place, newest in front. v2 kept as `corcho-v2.*`.
- Still proposed, not confirmed by the owner: the notification rules and the poster rules of v3. Someone without LinkedIn on their profile needs another way to be reached.
- 2026-12-22 Owner: "Sí, pedimos el contacto, como decís vos. Y empezar ya a implementarlo en la aplicación real."
- Added while building: the team can take an answer off a poster and each person their own (public words need it). The words of a hand cannot be taken off by the team, because the team cannot read them.
- Native review is off for this clone (`gentle-ai review mode status`), so none was started.
- Seen in Chrome on a production build with made-up people: 1440 light, 390 dark, no sideways scroll; lifting 57 fps, back 55 fps.
- T5 result: nobody but the author and the writer can get the words of a hand (by reading the code; the db tests that cover it pass). Defect: a web address with an @ passed as an email and was shown as a LinkedIn link. Fixed with a test.
- T5 notes left as they are: someone can offer a hand, read the contact and take the offer back; one's own unanswered help note is not lifted to the top for oneself.
- T6 found and fixed, each with a test: "Volver al corcho" was lost while the paper was still coming up; opening a profile from a held note left the page blocked.
