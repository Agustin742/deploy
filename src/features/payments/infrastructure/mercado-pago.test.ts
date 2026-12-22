import { describe, expect, it, vi } from "vitest";
import { createMercadoPago } from "./mercado-pago";

const reply = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

// The fields and values of a real payment made with test accounts on 2026-12-22.
const PAYMENT = {
  id: 195781137553,
  status: "approved",
  external_reference: "buy-1",
  transaction_amount: 350000,
  currency_id: "ARS",
  date_last_updated: "2026-12-22T17:46:44.000-04:00",
  transaction_details: { net_received_amount: 335650 },
};

describe("Mercado Pago client", () => {
  it("reads a payment", async () => {
    const fetch = reply(PAYMENT);
    expect(await createMercadoPago("token", fetch).readPayment("195781137553")).toEqual({
      id: "195781137553",
      purchaseId: "buy-1",
      status: "approved",
      amount: 350000,
      received: 335650,
      updatedAt: new Date("2026-12-22T21:46:44.000Z"),
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://api.mercadopago.com/v1/payments/195781137553");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer token");
  });

  it("gives null for a payment that does not exist, and fails on any other error", async () => {
    expect(await createMercadoPago("t", reply({}, 404)).readPayment("1")).toBeNull();
    await expect(createMercadoPago("t", reply({ message: "down" }, 500)).readPayment("1")).rejects.toThrow("500");
  });

  it("does not take another currency for pesos, and accepts payments that are not ours", async () => {
    expect(await createMercadoPago("t", reply({ ...PAYMENT, currency_id: "USD" })).readPayment("1")).toMatchObject({ amount: 0 });
    expect(await createMercadoPago("t", reply({ ...PAYMENT, external_reference: null })).readPayment("1")).toMatchObject({ purchaseId: "" });
  });

  it("opens a one-time checkout with the purchase id and the instalments of the plan", async () => {
    const fetch = reply({ id: "pref", init_point: "https://www.mercadopago.com.ar/checkout/x" }, 201);
    const url = await createMercadoPago("t", fetch).openCheckout({
      purchaseId: "buy-1", title: "Capacitación", amount: 350000, instalments: 3, payerEmail: "ana@x.com", returnUrl: "https://somosdeploy.com/x",
    });
    expect(url).toBe("https://www.mercadopago.com.ar/checkout/x");
    expect(JSON.parse(String(fetch.mock.calls[0]![1]?.body))).toMatchObject({
      items: [{ title: "Capacitación", quantity: 1, unit_price: 350000, currency_id: "ARS" }],
      external_reference: "buy-1",
      payer: { email: "ana@x.com" },
      payment_methods: { installments: 3 },
      back_urls: { success: "https://somosdeploy.com/x" },
    });
  });
});
