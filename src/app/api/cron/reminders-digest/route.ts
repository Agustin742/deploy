import { readAuthEnv } from "@/features/auth/infrastructure/auth-env";
import { isCronAuthorized } from "@/features/reminders/infrastructure/digest-auth";
import { createDigestSender } from "@/features/reminders/infrastructure/digest-sender";
import { runReminderDigest } from "@/features/reminders/infrastructure/digest-service";
import { getDb } from "@/shared/db/get-db";

/**
 * Daily reminder emails, called by the Hostinger cron job:
 * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/reminders-digest
 * Without a CRON_SECRET of at least 32 characters every call is refused.
 */
export async function POST(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET?.trim())) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const { baseURL, secret } = readAuthEnv();
  const run = await runReminderDigest({ db: getDb(), now: () => new Date(), send: createDigestSender(), baseUrl: baseURL, secret });
  return Response.json(run, { headers: { "Cache-Control": "no-store" } });
}
