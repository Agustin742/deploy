import { boolean, decimal, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

const pesos = (name: string) => decimal(name, { precision: 12, scale: 2, mode: "number" });

/**
 * What someone set out to buy, saved before they go to Mercado Pago. The id travels there as
 * `external_reference`, so a payment finds its way back whatever account paid it. No link to `user`:
 * the buyer may not have an account yet.
 */
export const purchases = mysqlTable(
  "purchases",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    /** A `PlanId` (see payments/domain/plans.ts). */
    planId: varchar("plan_id", { length: 32 }).notNull(),
    /** Email that gets the access. */
    email: varchar("email", { length: 255 }).notNull(),
    /** Email of the Mercado Pago account that pays. */
    payerEmail: varchar("payer_email", { length: 255 }).notNull(),
    /** Price on the day of the purchase. */
    amount: pesos("amount").notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    /** Monthly plans only, from here on. Id of the subscription in Mercado Pago. */
    subscriptionId: varchar("subscription_id", { length: 64 }),
    /** Status as Mercado Pago names it: pending, authorized, paused, cancelled. */
    subscriptionStatus: varchar("subscription_status", { length: 32 }),
    subscriptionUpdatedAt: timestamp("subscription_updated_at", { fsp: 3 }),
    /** End of the free days or of the last month paid. */
    paidUntil: timestamp("paid_until", { fsp: 3 }),
    /** End date this subscription last gave to the access. */
    accessEnd: timestamp("access_end", { fsp: 3 }),
  },
  (t) => [index("purchases_email_idx").on(t.email), index("purchases_payer_email_idx").on(t.payerEmail)],
);

/** Every charge as Mercado Pago last reported it. The key is their payment id, so a repeated notice cannot add a row. */
export const payments = mysqlTable(
  "payments",
  {
    id: varchar("id", { length: 32 }).primaryKey(),
    purchaseId: varchar("purchase_id", { length: 36 })
      .notNull()
      .references(() => purchases.id),
    /** Status as Mercado Pago names it: pending, approved, refunded, charged_back... */
    status: varchar("status", { length: 32 }).notNull(),
    amount: pesos("amount").notNull(),
    /** What is left after the fee. */
    received: pesos("received").notNull(),
    /** When Mercado Pago last changed it: older news is ignored. */
    providerUpdatedAt: timestamp("provider_updated_at", { fsp: 3 }).notNull(),
    /** Since when it counts; null while it does not (pending, refused, or the money went back). */
    countedAt: timestamp("counted_at", { fsp: 3 }),
    /** Whether it gave access time: only that can be taken back. */
    granted: boolean("granted").notNull().default(false),
  },
  (t) => [index("payments_purchase_idx").on(t.purchaseId)],
);
