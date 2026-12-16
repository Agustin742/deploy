import { findImage } from "@/features/events/infrastructure/events-repository";
import { getDb } from "@/shared/db/get-db";

/** The image of an event. Public, like the event; its address changes with the image, so it can be kept forever. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = /^\d{1,15}$/.test(id) ? await findImage(getDb(), Number(id)) : null;
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(image, "base64")), {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
