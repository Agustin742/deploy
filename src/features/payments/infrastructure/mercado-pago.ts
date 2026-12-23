import type { ProviderPayment } from "./payments-repository";
import type { CheckoutProvider, ProviderSubscription } from "./subscription-service";

const API = "https://api.mercadopago.com";
const TIMEOUT_MS = 15_000;

interface SubscriptionBody {
  id: string;
  status: string;
  external_reference: string | null;
  next_payment_date?: string | null;
  last_modified: string;
  auto_recurring: { transaction_amount: number; currency_id: string; free_trial?: object | null };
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

export interface PaymentReader {
  readPayment(id: string): Promise<ProviderPayment | null>;
  findPayments(purchaseId: string): Promise<string[]>;
}

/** The few calls the app makes to Mercado Pago. The token decides the account, and whether money is real. */
export function createMercadoPago(token: string, fetcher: typeof fetch = fetch): CheckoutProvider & PaymentReader {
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

    /** Ids of the payments made for a purchase, when nobody told which one it was. */
    async findPayments(purchaseId: string): Promise<string[]> {
      const response = await call(`/v1/payments/search?external_reference=${encodeURIComponent(purchaseId)}`);
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a payment search`);
      const body = (await response.json()) as { results?: { id: number }[] };
      return (body.results ?? []).map(({ id }) => String(id));
    },

    /** The subscription as it is now, or null when this account has no such subscription. */
    async readSubscription(id: string): Promise<ProviderSubscription | null> {
      const response = await call(`/preapproval/${encodeURIComponent(id)}`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a subscription read`);
      const body = (await response.json()) as SubscriptionBody;
      return {
        id: body.id,
        purchaseId: body.external_reference ?? "",
        status: body.status,
        amount: body.auto_recurring.currency_id === "ARS" ? body.auto_recurring.transaction_amount : 0,
        trial: Boolean(body.auto_recurring.free_trial),
        nextPaymentAt: body.next_payment_date ? new Date(body.next_payment_date) : null,
        updatedAt: new Date(body.last_modified),
      };
    },

    /**
     * Prepares a monthly subscription. `payerEmail` must be the one of the Mercado Pago account that
     * pays, and `returnUrl` a public address (localhost is refused).
     */
    async openSubscription({ purchaseId, title, amount, trial, payerEmail, returnUrl }) {
      const response = await call("/preapproval", {
        method: "POST",
        body: JSON.stringify({
          reason: title,
          external_reference: purchaseId,
          payer_email: payerEmail,
          back_url: returnUrl,
          status: "pending",
          auto_recurring: {
            frequency: 1,
            frequency_type: "months",
            transaction_amount: amount,
            currency_id: "ARS",
            ...(trial ? { free_trial: { frequency: trial.frequency, frequency_type: trial.unit } } : {}),
          },
        }),
      });
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a new subscription`);
      const body = (await response.json()) as { id: string; init_point: string };
      return { id: body.id, url: body.init_point };
    },

    /** It cannot be undone: whoever changes their mind subscribes again. */
    async cancelSubscription(id) {
      const response = await call(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
      if (!response.ok) throw new Error(`Mercado Pago answered ${response.status} to a cancellation`);
    },

    /** Prepares a one-time payment and returns the address where the buyer pays. */
    async openCheckout(checkout) {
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
