# Feature: Landing motion + typography redesign (phase 9)

Objective: rework the landing's typography and motion after the reference portfolio, keeping the current palette; minimal motion/typography touches in the app. Branch: `feat/landing-motion` (after `fix/app-review-bugs`). Delivery: direct local merge to `main` (user preference). Runner: Vitest (`pnpm test`), plus `pnpm typecheck`, `pnpm lint`, `pnpm build`.

## Specs
- S1 Keep the current color palette (user: "mantengamos la paleta actual").
- S2 Landing takes from https://www.aashishthakuri.com/about (user: "vamos con las cosas de ese portafolio"), as proposed and accepted on 2026-12-03:
  - S2.1 Typography: huge display headings, bold, tight negative tracking; small monospace labels (e.g. "01.", "↓" cues); large airy muted body text. Current fonts (Exo 2 / Source Sans 3 / IBM Plex Mono) unless a change is approved.
  - S2.2 Motion: hero headline words rise one by one on load; header drops in; sections reveal softly on scroll; one shared easing `cubic-bezier(.16, 1, .3, 1)`; subtle animated film grain overlay; a self-scrolling marquee of job platforms.
  - S2.3 Sections: "Servicios adicionales" as giant stacked numbered words (01., 02.) that light up while scrolling; closing contact with two-part pill buttons (e.g. "ESCRIBIR | WHATSAPP"); alternating light/dark section rhythm.
  - S2.4 Not taken: the cut-out object collage and its photos; URL changing while scrolling.
- S3 App, minimal (user: "alguna que otra cosita mínima, porque tenemos una aplicación funcional"): same easing, mono labels, soft reveal of section titles; no behavior changes.
- S4 Accessibility/perf constraints (assumption, from the design floor): respect `prefers-reduced-motion`; content visible without JS; no new dependency (no Lenis/GSAP); loops pause offscreen; no horizontal overflow at 360/768/1280.

## Tasks
- [x] M1 Landing typography + motion + sections (S1, S2, S4) — route: delegated (writer; reason: parent-context backstop, runs in parallel with the bug-fix writer on disjoint surfaces) — commit: 966eba9
- [x] M2 App minimal touches (S1, S3, S4) — route: inline (after `fix/app-review-bugs` lands; shares globals.css) — commit: see L6
- [x] M3 Browser check 360/768/1280 + impeccable detector — route: inline (L5, L6)

## Log
- L1 (2026-12-03, user): "Sí, primero haces esos arreglos de bugs, después me gustaría hacer un cambio visual completo, basándonos en una landing que me gusta mucho a nivel animaciones, tipografía, movimiento, que es de un portafolio. [...] decirme qué podemos sacar para integrar nosotros, por lo menos en la landing principal y alguna que otra cosita mínima, porque tenemos una aplicación funcional, eh, al resto de las partes de la página. https://www.aashishthakuri.com/about"
- L2 (2026-12-03, user): "Sí, sí, me gusta lo que planteas, que mantengamos la paleta actual y vamos con las cosas de ese portafolio que la verdad que me parecieron muy lindas, ¿eh? Vamos con eso."
- L3 Reference analysis (browser): Next.js + Lenis, pure CSS keyframes; display Montserrat 700 at ~115-130px with ~-4% tracking; mono labels; body 16.8/29.4 muted; easings --ease-premium (.16,1,.3,1) / --ease-soft (.22,.61,.36,1); grain overlay steps(6) 0.5s; heroWordRise 0.65s; headerDrop 1s; marquee; services list lit on scroll; two-part pills on contact.
- L4 Lenis not adopted: new dependency (high-risk item 5) and smooth-scroll hijacking hurts accessibility; native scroll kept.
- L5 (2026-12-03) M1 done by writer: new landing.css, landing-motion.tsx (IntersectionObserver reveals, motion-ready only when motion allowed), marquee.tsx (PLATS from applications/domain/platforms.ts); edited header, hero, value-sections, pricing, services-list, faq, footer, landing-page, tests. Writer checks: typecheck ok, lint ok, vitest landing 15/15. Parent browser check: 1280 and 360 no horizontal overflow (scrollWidth == viewport), 8 reveals all shown after scroll, motion-ready set; impeccable detect.mjs on src/features/landing/ui: [] (no findings). Behavior notes: final CTA accessible name now "Escribir WhatsApp"; landing uses .lp-reveal instead of global .reveal. Unverified: light theme contrast on bands, real-device smoothness.
- L6 (2026-12-03) M2 inline: --ease-premium token; unlayered .app-label (mono caption, 0.12em, muted) on Resumen section captions, account menu "Cuenta" and drawer "Datos de la oferta"; .view-title (-0.02em, 420ms rise/fade on PageHead h2, off for reduced motion). Gotcha: a layered class loses to the unlayered base heading rule, so these two classes are unlayered. Checks: typecheck ok, lint ok, vitest summary/app-shell/applications/shared 166/166; browser 1280: label renders IBM Plex Mono 1.44px tracking, title animates. Bug fixes landed before as 6d57868 (+ admin page owner check moved into Suspense; non-owner sees not-found UI with HTTP 200 instead of 404, verified with a non-owner session: no allowlist content leaked).
