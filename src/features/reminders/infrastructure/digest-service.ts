import "server-only";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { pendingHands } from "@/features/community/infrastructure/board-repository";
import { and, eq, isNull } from "drizzle-orm";
import { hasActiveAccess } from "@/features/access/infrastructure/active-access";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { applicationsSlice } from "@/features/applications/infrastructure/state-slice";
import { taskAlerts } from "@/features/member-tasks/domain/task-alerts";
import { pendingTasks } from "@/features/member-tasks/infrastructure/tasks-repository";
import { DEFAULT_TIMEZONE } from "@/features/scheduling/domain/availability";
import type { Application } from "@/features/state/domain/types";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { planDigest, todayIn, type LastDigest } from "../domain/digest";
import { computeReminders } from "../domain/rules";
import { signUnsubscribe } from "./digest-auth";
import { buildDigestMail } from "./digest-mail";
import { reminderEmails } from "./schema";

export interface DigestMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** For the mail client's own unsubscribe button (RFC 8058 one-click). */
  unsubscribeUrl: string;
}

export interface DigestDeps {
  db: Database;
  now: () => Date;
  send: (message: DigestMessage) => Promise<void>;
  /** Public origin of the app, e.g. https://somosdeploy.com. */
  baseUrl: string;
  /** Signs the unsubscribe links. */
  secret: string;
}

export interface DigestRun {
  sent: number;
  skipped: number;
  failed: number;
}

export const unsubscribeUrlFor = (baseUrl: string, userId: string, secret: string): string =>
  `${baseUrl}/api/reminders/unsubscribe?u=${encodeURIComponent(userId)}&t=${signUnsubscribe(userId, secret)}`;

const parseKeys = (raw: string): string[] => {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
};

/**
 * One cron run: every member with an account gets today's email when `planDigest` says so. A failure
 * with one member is logged and the run goes on with the rest; the row is only written after the send,
 * so a failed email is tried again on the next run.
 */
export async function runReminderDigest(deps: DigestDeps): Promise<DigestRun> {
  const { db } = deps;
  const today = todayIn(DEFAULT_TIMEZONE, deps.now());
  const members = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .innerJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(allowedEmails.role, "member"), hasActiveAccess(deps.now())));
  const rows = await db.select().from(reminderEmails);
  const lastByUser = new Map(
    rows.map((r): [string, LastDigest] => [r.userId, { sentOn: r.lastSentOn, keys: parseKeys(r.lastKeys), unsubscribed: r.unsubscribedAt !== null }]),
  );

  const run: DigestRun = { sent: 0, skipped: 0, failed: 0 };
  for (const member of members) {
    try {
      const { apps } = (await applicationsSlice.read(db, member.id)) as { apps?: Application[] };
      const reminders = computeReminders(apps ?? [], today);
      const tasks = taskAlerts(await pendingTasks(db, member.id), deps.now());
      const hands = await pendingHands(db, { userId: member.id, owners: readOwnerEmails() }, deps.now()).catch((error: unknown) => {
        // The board is an extra here: without it, the member still gets their questions and tasks.
        console.error("[reminder-digest] board failed", member.id, error);
        return [];
      });
      const plan = planDigest({ reminders, tasks, hands, last: lastByUser.get(member.id) ?? null, today });
      if (!plan.send) {
        run.skipped += 1;
        continue;
      }
      const unsubscribeUrl = unsubscribeUrlFor(deps.baseUrl, member.id, deps.secret);
      const mail = buildDigestMail({ name: member.name, reminders, tasks, hands, appUrl: `${deps.baseUrl}/app`, unsubscribeUrl });
      await deps.send({ to: member.email, ...mail, unsubscribeUrl });
      const lastKeys = JSON.stringify(plan.keys);
      await db
        .insert(reminderEmails)
        .values({ userId: member.id, lastSentOn: today, lastKeys })
        .onDuplicateKeyUpdate({ set: { lastSentOn: today, lastKeys } });
      run.sent += 1;
    } catch (error) {
      console.error("[reminder-digest] member failed", member.id, error);
      run.failed += 1;
    }
  }
  return run;
}

/** Stops the emails for this member. Idempotent: the first unsubscribe time is kept. */
export async function unsubscribeMember(db: Database, userId: string, now: Date): Promise<void> {
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId)).limit(1);
  if (!exists) return;
  await db.insert(reminderEmails).values({ userId, unsubscribedAt: now }).onDuplicateKeyUpdate({ set: { userId } });
  await db
    .update(reminderEmails)
    .set({ unsubscribedAt: now })
    .where(and(eq(reminderEmails.userId, userId), isNull(reminderEmails.unsubscribedAt)));
}
