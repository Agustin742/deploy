import { and, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { isValidEmail } from "@/features/access/domain/email";
import { findActiveRole } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema";
import type { PaymentReader } from "./mercado-pago";
import { findPurchase, type Purchase } from "./payments-repository";
import { receivePayment, type PaymentDeps } from "./payment-service";
import { payments, purchases } from "./schema";
import { receiveSubscription, type CheckoutProvider } from "./subscription-service";

export interface ConfirmDeps extends PaymentDeps {
  findPayments: PaymentReader["findPayments"];
  readSubscription: CheckoutProvider["readSubscription"];
}

/** What is known when the buyer comes back. The ids come in the address, so they only say what to look at. */
export interface Return {
  paymentId?: string;
  subscriptionId?: string;
  /** The purchase this browser opened, when it is the same one. */
  purchase: Purchase | null;
}

const isPaymentId = (id: string | undefined): id is string => typeof id === "string" && /^\d{1,32}$/.test(id);
const isSubscriptionId = (id: string | undefined): id is string => typeof id === "string" && /^\w{1,64}$/.test(id);

/** Whether a payment of the purchase counts, or its free days started. */
async function isPaid(db: Database, purchaseId: string): Promise<boolean> {
  if ((await findPurchase(db, purchaseId))?.paidUntil) return true;
  const counted = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.purchaseId, purchaseId), isNotNull(payments.countedAt))).limit(1);
  return counted.length > 0;
}

/**
 * Asks Mercado Pago about the purchase when the buyer comes back, so a lost notice does not leave
 * someone who paid without access. It does what a notice does, so whichever comes second changes nothing.
 */
export async function confirmPurchase(deps: ConfirmDeps, back: Return): Promise<boolean> {
  const { db } = deps;
  let purchaseId = back.purchase?.id;
  if (isPaymentId(back.paymentId)) {
    await receivePayment(deps, back.paymentId);
    const [saved] = await db.select({ purchaseId: payments.purchaseId }).from(payments).where(eq(payments.id, back.paymentId)).limit(1);
    if (saved) purchaseId = saved.purchaseId;
  } else {
    const subscriptionId = isSubscriptionId(back.subscriptionId) ? back.subscriptionId : back.purchase?.subscriptionId;
    if (subscriptionId) {
      await receiveSubscription(deps, subscriptionId);
      const [saved] = await db.select({ id: purchases.id }).from(purchases).where(eq(purchases.subscriptionId, subscriptionId)).limit(1);
      if (saved) purchaseId = saved.id;
    }
  }
  if (!purchaseId) return false;
  if (await isPaid(db, purchaseId)) return true;
  for (const id of await deps.findPayments(purchaseId)) await receivePayment(deps, id);
  return isPaid(db, purchaseId);
}

/** Whether another purchase for the same email was paid, even if its money went back later. */
async function paidByAnother(db: Database, purchase: Purchase): Promise<boolean> {
  const others = await db
    .select({ id: purchases.id })
    .from(purchases)
    .leftJoin(payments, eq(payments.purchaseId, purchases.id))
    .where(
      and(
        eq(purchases.email, purchase.email),
        ne(purchases.id, purchase.id),
        or(isNotNull(purchases.paidUntil), isNotNull(payments.countedAt), inArray(payments.status, ["refunded", "charged_back"])),
      ),
    )
    .limit(1);
  return others.length > 0;
}

/**
 * How the buyer of a paid purchase gets in. `direct`: this payment opened the access and nobody has an
 * account with that email, so there is nothing of anyone to see. `mail`: the email has to be proven first,
 * because anyone can pay writing the email of another person. An owner always proves it: their role does
 * not come from the payment. So does someone whose access another purchase paid. `none`: no access.
 */
export async function entryOf({ db, now, owners }: { db: Database; now: Date; owners: readonly string[] }, purchase: Purchase): Promise<"direct" | "mail" | "none"> {
  if (!isValidEmail(purchase.email) || !(await isPaid(db, purchase.id)) || !(await findActiveRole(db, purchase.email, now))) return "none";
  if (owners.includes(purchase.email) || (await paidByAnother(db, purchase))) return "mail";
  const [account] = await db.select({ id: user.id }).from(user).where(eq(user.email, purchase.email)).limit(1);
  const [access] = await db.select().from(allowedEmails).where(eq(allowedEmails.email, purchase.email)).limit(1);
  const openedByPayment = access && access.accessUntil && !access.addedBy && access.createdAt >= purchase.createdAt;
  return !account && openedByPayment ? "direct" : "mail";
}
