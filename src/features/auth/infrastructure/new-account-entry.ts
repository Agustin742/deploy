import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import type { Database } from "@/shared/db/client";
import { user as users } from "@/shared/db/schema";

/** The shape Better Auth takes to check a body, written by hand: the project has no schema library. */
const emailBody = {
  "~standard": {
    version: 1 as const,
    vendor: "deploy-your-career",
    types: undefined as { input: { email: string }; output: { email: string } } | undefined,
    validate: (body: unknown) => {
      const email = (body as { email?: unknown } | undefined)?.email;
      return typeof email === "string" ? { value: { email } } : { issues: [{ message: "email is required" }] };
    },
  },
};

/**
 * Signs in someone who just paid, creating their account. Only callable from the server, and only for an
 * email without an account. The email stays unverified: the first time its owner signs in with a link,
 * Better Auth closes the sessions opened this way. Until then Google is not linked to the account.
 */
export const newAccountEntry = (db: Database) =>
  ({
    id: "new-account-entry",
    endpoints: {
      enterNewAccount: createAuthEndpoint.serverOnly({ method: "POST", requireHeaders: true, body: emailBody }, async (ctx) => {
        const { email } = ctx.body;
        const id = crypto.randomUUID();
        // The email is unique: with an account already there, this fails and nobody gets in.
        // Written directly because the hook on new users only takes proven emails; the session has its own check.
        await db.insert(users).values({ id, name: "", email, emailVerified: false });
        const account = await ctx.context.internalAdapter.findUserById(id);
        const session = account && (await ctx.context.internalAdapter.createSession(id));
        if (!session) throw new APIError("INTERNAL_SERVER_ERROR");
        await setSessionCookie(ctx, { session, user: account });
        return ctx.json({ ok: true });
      }),
    },
  }) satisfies BetterAuthPlugin;
