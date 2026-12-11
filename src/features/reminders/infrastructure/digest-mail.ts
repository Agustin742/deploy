import type { Reminder } from "../domain/rules";
import { contextFor, questionFor } from "../ui/reminder-copy";

export interface DigestMailInput {
  name: string;
  reminders: readonly Reminder[];
  /** Where Pendientes lives. */
  appUrl: string;
  unsubscribeUrl: string;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** The daily email: the same questions and words as Pendientes, a button to answer, and the way out. */
export function buildDigestMail({ name, reminders, appUrl, unsubscribeUrl }: DigestMailInput): { subject: string; text: string; html: string } {
  const count = reminders.length;
  const subject =
    count === 1 ? "Tenés 1 pregunta pendiente en Deploy your Career" : `Tenés ${count} preguntas pendientes en Deploy your Career`;
  const first = name.trim().split(/\s+/)[0] ?? "";
  const greeting = first ? `Hola ${first},` : "Hola,";
  const intro = "Hay novedades en tus postulaciones que te conviene responder. Te lleva un toque:";
  const items = reminders.map((r) => ({ question: questionFor(r), context: contextFor(r) }));

  const text = [
    greeting,
    "",
    intro,
    "",
    ...items.map((i) => `- ${i.question} (${i.context})`),
    "",
    `Respondelas en Pendientes: ${appUrl}`,
    "",
    `Si no querés recibir estos emails: ${unsubscribeUrl}`,
  ].join("\n");

  const safeApp = escapeHtml(appUrl);
  const safeUnsubscribe = escapeHtml(unsubscribeUrl);
  const list = items
    .map(
      (i) =>
        `<li style="margin:0 0 12px"><strong>${escapeHtml(i.question)}</strong><br><span style="font-size:13px;color:#4c4c4c">${escapeHtml(i.context)}</span></li>`,
    )
    .join("");
  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#1e1e1e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:100%;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<h1 style="margin:0 0 16px;font-size:20px">Deploy your Career</h1>
<p style="margin:0 0 8px;line-height:1.5">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(intro)}</p>
<ul style="margin:0 0 24px;padding-left:20px;line-height:1.4">${list}</ul>
<p style="margin:0 0 24px"><a href="${safeApp}" style="display:inline-block;background:#253ff6;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px">Responder en Pendientes</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#4c4c4c;line-height:1.5">Te escribimos solo cuando aparece una pregunta nueva. <a href="${safeUnsubscribe}" style="color:#4c4c4c">No quiero recibir estos emails</a>.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
