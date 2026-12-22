import type { ProviderPayment } from "./payments-repository";

const API = "https://api.mercadopago.com";
const TIMEOUT_MS = 15_000;

export interface OneTimeCheckout {
  purchaseId: string;
  title: string;
  amount: number;
  instalments: number;
  payerEmail: string;
  /** Public https address: Mercado Pago refuses localhost for subscriptions and does not return to it on its own. */
  returnUrl: string;
}

interface PaymentBody {
  id: number;
  status: string;
  external_reference: string | null;
  transaction_amount: number;
  currency_id: string;
  date_last_updated: string;
  transaction_details?: { net_received_amount?: number };
}

/** The few calls the app makes to Mercado Pago. The token decides the account, and whether money is real. */
export function createMercadoPago(token: string, fetcher: typeof fetch = fetch) {
  const call = (path: string, init: RequestInit = {}) =>
    fetcher(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  return {
    /** The payment as it is now, or null when this account has no such payment. */
    async readPayment(id: string): Promise<ProviderPayment | null> {
      const response = await call(`/v1/payments/${encodeURIComponent(id)}`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a payment read`);
      const body = (await response.json()) as PaymentBody;
      return {
        id: String(body.id),
        purchaseId: body.external_reference ?? "",
        status: body.status,
        // Prices are in pesos: another currency is worth nothing here, so the amount check refuses it.
        amount: body.currency_id === "ARS" ? body.transaction_amount : 0,
        received: body.transaction_details?.net_received_amount ?? 0,
        updatedAt: new Date(body.date_last_updated),
      };
    },

    /** Prepares a one-time payment and returns the address where the buyer pays. */
    async openCheckout(checkout: OneTimeCheckout): Promise<string> {
      const response = await call("/checkout/preferences", {
        method: "POST",
        body: JSON.stringify({
          items: [{ id: checkout.purchaseId, title: checkout.title, quantity: 1, unit_price: checkout.amount, currency_id: "ARS" }],
          external_reference: checkout.purchaseId,
          payer: { email: checkout.payerEmail },
          payment_methods: { installments: checkout.instalments },
          back_urls: { success: checkout.returnUrl, pending: checkout.returnUrl, failure: checkout.returnUrl },
          auto_return: "approved",
        }),
      });
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a new checkout`);
      return ((await response.json()) as { init_point: string }).init_point;
    },
  };
}
