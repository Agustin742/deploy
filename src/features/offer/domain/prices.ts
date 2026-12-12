/**
 * Price of one coaching session per country, with the limited-time promotion. The tool comes included
 * with the coaching. Amounts are display strings written the way each country reads them.
 */
export interface SessionPrice {
  country: string;
  base: string;
  promo: string;
}

export const PROMO_DISCOUNT = 15;

export const SESSION_PRICES: readonly SessionPrice[] = [
  { country: "Argentina", base: "ARS 60.000", promo: "ARS 51.000" },
  { country: "Chile", base: "CLP 38.000", promo: "CLP 32.300" },
  { country: "Perú", base: "S/ 130", promo: "S/ 110,50" },
  { country: "Uruguay", base: "UYU 1.500", promo: "UYU 1.275" },
  { country: "Colombia", base: "COP 130.000", promo: "COP 110.500" },
  { country: "México", base: "MXN 740", promo: "MXN 629" },
  { country: "España", base: "35 €", promo: "29,75 €" },
  { country: "Resto de LATAM", base: "US$38", promo: "US$32,30" },
];
