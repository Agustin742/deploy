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
  it("finds the payments of a purchase", async () => {
    const fetch = reply({ results: [PAYMENT, { id: 2 }] });
    expect(await createMercadoPago("token", fetch).findPayments("buy-1")).toEqual(["195781137553", "2"]);
    expect(fetch.mock.calls[0]![0]).toBe("https://api.mercadopago.com/v1/payments/search?external_reference=buy-1");
  });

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

  // The fields and values of a real subscription made with test accounts on 2026-12-22.
  const SUBSCRIPTION = {
    id: "258e1636072d41c9bb7c80543554efe5",
    status: "authorized",
    external_reference: "buy-1",
    next_payment_date: "2026-12-29T17:49:43.000-04:00",
    last_modified: "2026-12-22T18:05:14.264-04:00",
    auto_recurring: { transaction_amount: 25000, currency_id: "ARS", free_trial: { frequency: 7, frequency_type: "days" } },
    init_point: "https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=2",
  };

  it("reads a subscription", async () => {
    expect(await createMercadoPago("t", reply(SUBSCRIPTION)).readSubscription("258e")).toEqual({
      id: "258e1636072d41c9bb7c80543554efe5",
      purchaseId: "buy-1",
      status: "authorized",
      amount: 25000,
      trial: true,
      nextPaymentAt: new Date("2026-12-29T21:49:43.000Z"),
      updatedAt: new Date("2026-12-22T22:05:14.264Z"),
    });
    expect(await createMercadoPago("t", reply({}, 404)).readSubscription("x")).toBeNull();
  });

  it("opens a monthly subscription, with free days only when asked, and cancels it", async () => {
    const fetch = reply(SUBSCRIPTION, 201);
    const input = { purchaseId: "buy-1", title: "Plataforma", amount: 25000, payerEmail: "ana@x.com", returnUrl: "https://somosdeploy.com/x" };
    const client = createMercadoPago("t", fetch);
    expect(await client.openSubscription({ ...input, trial: { frequency: 7, unit: "days" } })).toEqual({ id: SUBSCRIPTION.id, url: SUBSCRIPTION.init_point });
    await client.openSubscription(input);
    await client.cancelSubscription("258e");
    const bodies = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies[0]).toEqual({
      reason: "Plataforma",
      external_reference: "buy-1",
      payer_email: "ana@x.com",
      back_url: "https://somosdeploy.com/x",
      status: "pending",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: 25000, currency_id: "ARS", free_trial: { frequency: 7, frequency_type: "days" } },
    });
    expect(bodies[1].auto_recurring).not.toHaveProperty("free_trial");
    expect(bodies[2]).toEqual({ status: "cancelled" });
    expect(fetch.mock.calls[2]).toMatchObject(["https://api.mercadopago.com/preapproval/258e", { method: "PUT" }]);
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
