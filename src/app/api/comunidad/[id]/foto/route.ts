import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import { findPhoto } from "@/features/community/infrastructure/community-repository";
import { getDb } from "@/shared/db/get-db";

/** The photo of a profile, only for people with an account. Its address changes with the photo, so their browser can keep it. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAllowedSession();
  const { id } = await params;
  const photo =
    session && /^\d{1,15}$/.test(id) ? await findPhoto(getDb(), { userId: session.user.id, owners: readOwnerEmails() }, Number(id)) : null;
  if (!photo) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(Buffer.from(photo, "base64")), {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=604800, immutable" },
  });
}
