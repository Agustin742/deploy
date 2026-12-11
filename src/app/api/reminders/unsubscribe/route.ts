import { readAuthEnv } from "@/features/auth/infrastructure/auth-env";
import { verifyUnsubscribe } from "@/features/reminders/infrastructure/digest-auth";
import { unsubscribeMember } from "@/features/reminders/infrastructure/digest-service";
import { getDb } from "@/shared/db/get-db";

const page = (body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Deploy your Career</title></head><body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#1e1e1e"><main style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px"><h1 style="margin:0 0 16px;font-size:20px">Deploy your Career</h1>${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

const INVALID = page(`<p style="line-height:1.5">Este link no es válido. Si querés dejar de recibir los emails, usá el link del último que te llegó.</p>`, 400);

const signed = (request: Request): string | null => {
  const url = new URL(request.url);
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  return userId && verifyUnsubscribe(userId, token, readAuthEnv().secret) ? userId : null;
};

/** Asks first: link scanners in mail servers open GET links, and they must not unsubscribe anyone. */
export function GET(request: Request) {
  if (!signed(request)) return INVALID;
  return page(
    `<p style="margin:0 0 24px;line-height:1.5">¿Querés dejar de recibir los emails con tus preguntas pendientes? Las vas a seguir viendo en Pendientes cuando entres.</p><form method="post"><button type="submit" style="background:#253ff6;color:#fff;border:0;font-weight:bold;padding:12px 24px;border-radius:8px;cursor:pointer">No quiero recibirlos</button></form>`,
  );
}

/** The confirm button, and the mail client's one-click unsubscribe (RFC 8058), both post here. */
export async function POST(request: Request) {
  const userId = signed(request);
  if (!userId) return INVALID;
  await unsubscribeMember(getDb(), userId, new Date());
  return page(`<p style="line-height:1.5">Listo, no te vamos a mandar más estos emails.</p>`);
}
