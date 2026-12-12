import { describe, expect, it } from "vitest";
import { PROMO_DISCOUNT, SESSION_PRICES } from "./prices";

/** "ARS 60.000" -> 60000, "S/ 110,50" -> 110.5, "US$32,30" -> 32.3 (dot groups thousands, comma marks decimals). */
const amount = (price: string): number => Number(price.replace(/[^\d,]/g, "").replace(",", "."));

describe("SESSION_PRICES", () => {
  it("lists the eight markets in the order the client gave", () => {
    expect(SESSION_PRICES.map((p) => p.country)).toEqual([
      "Argentina",
      "Chile",
      "Perú",
      "Uruguay",
      "Colombia",
      "México",
      "España",
      "Resto de LATAM",
    ]);
  });

  it.each(SESSION_PRICES)("$country: the promo price is the base price minus the discount", ({ base, promo }) => {
    expect(amount(promo)).toBeCloseTo(amount(base) * (1 - PROMO_DISCOUNT / 100), 2);
  });
});
