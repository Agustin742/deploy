# Mercado Pago payments

Objective: a person picks a plan on the site, pays with Mercado Pago and gets access without anyone adding their email by hand.
Branch: `feat/mercado-pago-payments` (from `4cbffd5`). Delivery: ask-on-risk; nothing is pushed without the owner's OK. Tests: `pnpm vitest run --project unit`; db tests need Docker, one run at a time.

## Specs

- S1 Prices in ARS. Without coach 25.000 per month, 7 days free. With a Somos Deploy coach: included with the sessions, enabled by hand as today. External coach 50.000 per month or 500.000 per year, 1 month free. Training 350.000 per person, provisional ("dejalo en 350 de momento hasta que lo hable con fran"), includes one year, up to 3 interest-free instalments; then 50.000 per month.
- S2 A coach's payment covers their clients, up to 10 ("10").
- S3 Paid access has an end date. People already enabled by hand have none and keep their access.
- S4 A failed charge gives 7 days before the access is cut. Whoever cancels keeps the access until the end of what they paid. Data is never deleted.
- S5 When a coach's access ends, their clients keep theirs for 30 more days.
- S6 A payment never changes the coach or the role of someone who already has access.
  - Paying the training does not make anyone a coach: the founders do it by hand ("Prefiero cambiarlo a mano"). The payment is recorded and shown to them.
- S7 A payment counts once, even when the notice arrives twice or out of order. A notice is verified, and the real payment is read from Mercado Pago, before anything is enabled.
- S8 Monthly plans are automatic subscriptions; the training and the coach's year are one-time payments (Checkout Pro). Money is released after 35 days (account setting). Argentina only for now. Prices live in one place and are reviewed every 3 months.
- S9 An external coach sees only their own clients.
- S10 The person leaves two emails: the one for the app and the one of their Mercado Pago account. Mercado Pago refuses a subscription when `payer_email` is not the payer's.
- S11 Tests with Mercado Pago use test accounts only. Keys are never pasted in the chat nor committed.

## Tasks

- T1 Probe Mercado Pago with test accounts (S8, S10, S11). Inline. One-time payment and subscription work; left: rejected card, cancel, notices, interest-free instalments.
- T2 Access with an end date (S3, S5). Inline. Done, see Log.
- T3 Payments ledger (S7). Inline. Done, see Log; its independent check goes together with T4, the first code that uses it.
- T4 One-time payment and its notice (S1, S6, S7, S8). Inline. Built; left: a real notice from Mercado Pago with test accounts through a temporary public address.
- T5 Monthly subscription: free days, renewal, failed charge, cancel (S1, S4, S8, S10). Inline. Built; checked independently; left: a refused renewal and real notices.
- T6 Coach limits (S2, S9). Inline. Built; left: independent check, together with T7.
- T7 Screens: plans, "Mi plan", ended access, payments for the owners. Inline. Pending. The owners must see the payments that need a hand: the training, a member who buys the coach's year, a payment for less than the price, and partial refunds (they stay approved). Before opening a checkout, the screen must stop or warn: someone enabled by hand or with another role (they would pay for nothing), someone with a subscription running, and someone with paid time left (a new subscription does not add to it).
- T8 Go live: production keys, one small real payment and its refund. Pending. After the deploy, check that someone enabled by hand can still sign in, not only `/api/health`.

## Log

- L1 2026-12-22, owner: "Bien, vamos a empezar a integrar, por lo menos como para hacerle de pago hasta ahora, lo que es Mercado Pago. [...] Voy a utilizar mi cuenta, ya que ahora soy co-founder [...] los coach que son capacitados tienen un año de uso de la plataforma. Se les cobraría solamente la capacitación [...] El tema de las sesiones se maneja por aparte. [...] si quieres usar la plataforma y ya sos coach y no sos parte del programa que hicimos nosotros para enseñar, es otro precio."
- L2 2026-12-22: Mercado Pago "es una decisión ya tomada por ambos [...] por lo menos de momento". It replaces dLocal Go for now.
- L3 2026-12-22: Francisca answered the pricing form; the owner corrected the coach's year to 500.000 and set 10 clients. The plan was approved ("vamos").
- L4 Documentation facts: subscriptions have no test keys of their own, the token of a test seller account is used; seller and buyer must both be test accounts of the same country. The signature format of the notices is not in the pages read: confirm it with the official SDK.
- L5 T2: the rule lives only in `hasActiveAccess` (`src/features/access/infrastructure/active-access.ts`), used by the access gate, the daily email and the community. RED: 4 failing in `allowlist-repository.db.test.ts`; GREEN: 33 of 33 in access, reminders and community actions; the other 21 db files 281 of 281; unit 1303 of 1303. An ended access shows today's "email not enabled" message until T7.
- L6 Independent check of T2 (commit `46a1956`): S3 and S5 met, no data deleted, no blockers. Its two follow-ups are in T6 and T8. Adding an ended person again in the admin panel does not renew them: covered by T7.
- L7 T1: the test seller token works (`MLA`, test account).
- L8 T1, one-time payment with test accounts: the Suscripciones application also creates and charges Checkout Pro payments, so one application is enough. `external_reference` comes back on the payment (`/v1/payments/search`). Payment of 350.000: `approved` / `accredited`, fee 14.350 (4,1 %), received 335.650, released 18 days later. That matches the 18-day fee found on third-party sites (3,39 % + IVA); the owner's real account still has to be set to 35 days. Paid in 1 instalment: interest-free instalments not seen yet.
- L9 T1, subscription with test accounts: `/preapproval` 25.000 per month with 7 free days goes from `pending` to `authorized`, first charge on day 7, paid with `account_money`. The buyer saw the free week; the checkout offers the cards of their Mercado Pago account or its balance, so they need an account. `back_url` refuses localhost.
- L10 T3: `purchases` keeps the price of the day and both emails, its id is the `external_reference`; `payments` is keyed by the Mercado Pago payment id and `counted_at` is set once. 7 of 7 db tests, including two notices at the same time, old news after a refund and a dispute. The tests were written first but not run against missing code, so no RED was observed.
- L11 2026-12-22, owner: "Es un caso muy particular el que me decís. Prefiero cambiarlo a mano, honestamente." Also saw a first payment refused for lack of balance. That is a refusal at the checkout; a refused monthly renewal is still to be tested.
- L12 T1, more facts: a cancelled subscription keeps `next_payment_date`, which gives the end of what was paid (S4); cancelling cannot be undone. Training checkout with a test card: 1, 2 and 3 instalments and no more; 3 instalments cost the buyer 418.915 (19,7 % more), so interest-free is not on and its cost to the founders is unknown.
- L13 T4: `POST /api/mercado-pago/avisos` checks the signature (same text and hash as the official SDK 3.7.0), reads the real payment and applies it in the transaction that records it. The coach's year gives a new coach access for a year or adds one; refunds take it back (assumption, the owner has not decided it). RED: both unit files failed on the missing modules; GREEN: unit 11 of 11, db 13 of 13.
- L14 Independent check of T3 and T4 (commit `e631c03`): no way found to get access without paying; one blocker, a payment disputed twice took back two years. Fixed: a payment remembers whether it counts and whether it gave time, only that time is taken back, and a dispute that is won gives it back. A payment for less than the price is now stored without counting. RED: 4 failing; GREEN: db 16 of 16. Known: two first purchases for the same new email at the same moment can deadlock; the 500 makes Mercado Pago send the notice again.
- L15 Test payment of the training read back again: 350.000 in 1 instalment, 335.650 received. A payment in 3 instalments is still to be seen.
- L16 Recheck of the refund fix at `c76ee52`: fixed, the three sequences take back one year only.
- L17 T5 waits for one fact: whether the automatic charges of a subscription carry its `external_reference`, and what a refused renewal looks like. A daily test subscription (`daily` in the probe) shows both.
- L18 T5, seen with a daily test subscription: the first charge came one second after accepting, its payment carries our `external_reference` and the subscription id, fee 4,1 % (1.000 gives 959). `summarized` counts charges and has a `semaphore` (green now). The second, automatic charge is due 2026-12-23 19:26 Argentina time and is still to be seen, and so is a refused renewal.
- L19 T5 built: free days open the access when the card is in, each charge adds a month, 7 days more while the subscription goes on, a cancelled one ends when what was paid ends, a returned charge takes its month back, free days once per app email or Mercado Pago account. Nothing calls the purchase or cancel functions yet (T7). Tests and code were written together, so RED was not observed. Checks: typecheck and lint clean, unit 21 of 21, db 29 of 29 (payments only; full suites not run again).
- L20 Independent check of T5 (`583b993`): S6, S7 and S10 met; three blockers, all fixed. Free days could be chained through checkouts opened before using them; a returned charge could cut time paid with another subscription; cancelling did nothing when the subscription notice was lost. Also fixed: a cancellation with a lowered amount was ignored, and cancelling again after a failed save threw. Free days are once per person across all plans. RED: 5 failing. One earlier test gave the same person two free periods and now uses a person without any. Left for T7: purchases that overlap access someone already has. Known: simultaneous notices can deadlock; the 500 makes Mercado Pago send them again.
- L21 Recheck of the T5 fixes at `4899b27`: the five cases are fixed; two returns at the same moment can deadlock once and the repeated notice settles it.
- L22 T6 built. A coach with an end date covers 10 clients; clients who pay for themselves do not count, and a coach enabled by hand has no limit. The founders can go over it when they assign someone (assumption). Removing or demoting a coach who pays leaves their covered clients the 30 days instead of endless access. An ended coach gets no new session requests. S9 already held (`canManage`, `listAllowed`). RED: 3 failing (the booking test failed on a missing import, so its RED does not count); GREEN: db 54 of 54, unit 120 of 120 (access and scheduling only).
- L23 The Engram copy of this document is behind this file; refresh it at the next task change.
