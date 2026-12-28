import { describe, expect, it } from "vitest";
import { PLANS } from "@/features/payments/domain/plans";
import { COUNTRIES, HOME_COUNTRY, PLATFORM_MONTH_ABROAD, PROMO_DISCOUNT, SESSION_PRICES } from "./prices";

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

  it.each(SESSION_PRICES)("$country: the promo price takes at least the promised discount from the base price", ({ base, promo }) => {
    const discount = (1 - amount(promo) / amount(base)) * 100;
    expect(discount).toBeGreaterThanOrEqual(PROMO_DISCOUNT - 1e-9);
    expect(discount).toBeLessThan(PROMO_DISCOUNT + 0.1);
  });

  it("shows in Argentina the same amount Mercado Pago charges", () => {
    expect(SESSION_PRICES[0].country).toBe(HOME_COUNTRY);
    expect(amount(SESSION_PRICES[0].promo)).toBe(PLANS.session.amount);
    expect(PLANS.session.amount).toBe(75_000);
  });

  it("has a price of the platform for every other country", () => {
    expect([HOME_COUNTRY, ...Object.keys(PLATFORM_MONTH_ABROAD)]).toEqual(COUNTRIES);
  });
});
