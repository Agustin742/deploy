/**
 * Price of one coaching session per country, with the limited-time promotion. The tool comes included
 * with the coaching. Amounts are display strings written the way each country reads them.
 */
export interface SessionPrice {
  country: string;
  base: string;
  promo: string;
}

/** Per cent. The amounts are round, so each country gives this or a few hundredths more, never less. */
export const PROMO_DISCOUNT = 10;

/** Reviewed 2026-12-28: every country pays what ARS 75.000 was worth that day (USD 46), rounded. */
export const SESSION_PRICES: readonly SessionPrice[] = [
  { country: "Argentina", base: "ARS 83.400", promo: "ARS 75.000" },
  { country: "Chile", base: "CLP 52.000", promo: "CLP 46.800" },
  { country: "Perú", base: "S/ 180", promo: "S/ 162" },
  { country: "Uruguay", base: "UYU 2.100", promo: "UYU 1.890" },
  { country: "Colombia", base: "COP 175.000", promo: "COP 157.500" },
  { country: "México", base: "MXN 1.020", promo: "MXN 918" },
  { country: "España", base: "48 €", promo: "43,20 €" },
  { country: "Resto de LATAM", base: "US$50", promo: "US$45" },
];

/** Where Mercado Pago charges, in pesos. Everywhere else the payment is arranged by chat. */
export const HOME_COUNTRY = "Argentina";
export const COUNTRIES: readonly string[] = SESSION_PRICES.map(({ country }) => country);

/** One month of the platform without a coach outside Argentina, at the same exchange rates. */
export const PLATFORM_MONTH_ABROAD: Readonly<Record<string, { amount: number; before?: string; after?: string }>> = {
  Chile: { amount: 15_500, before: "CLP " },
  Perú: { amount: 54, before: "S/ " },
  Uruguay: { amount: 640, before: "UYU " },
  Colombia: { amount: 52_000, before: "COP " },
  México: { amount: 305, before: "MXN " },
  España: { amount: 14.5, after: " €" },
  "Resto de LATAM": { amount: 15, before: "US$" },
};
