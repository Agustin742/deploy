import type { TaskAlert } from "@/features/member-tasks/domain/task-alerts";
import type { Reminder } from "../domain/rules";
import { contextFor, questionFor } from "../ui/reminder-copy";

export interface DigestMailInput {
  name: string;
  reminders: readonly Reminder[];
  /** The member's pending tasks from their companion. */
  tasks?: readonly TaskAlert[];
  /** Who offered a hand on the board and has not been read yet. */
  hands?: readonly { helper: string; text: string }[];
  /** Where Pendientes and the tasks live. */
  appUrl: string;
  unsubscribeUrl: string;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const whoHelps = (hands: readonly { helper: string }[]): string => {
  const names = [...new Set(hands.map((h) => h.helper))];
  return `${new Intl.ListFormat("es", { type: "conjunction" }).format(names)} te ${names.length === 1 ? "da" : "dan"} una mano`;
};

function subjectFor(questions: number, tasks: number, hands: readonly { helper: string }[]): string {
  if (!questions && !tasks) return `${whoHelps(hands)} en el corcho`;
  const parts = [questions ? plural(questions, "pregunta", "preguntas") : "", tasks ? plural(tasks, "tarea", "tareas") : ""].filter(Boolean);
  const pending = questions + tasks === 1 ? "pendiente" : "pendientes";
  return `${hands.length ? `${whoHelps(hands)}. ` : ""}Tenés ${parts.join(" y ")} ${pending} en Deploy your Career`;
}

const taskLine = (t: TaskAlert) => (t.stalledDays === null ? t.title : `${t.title} (hace ${t.stalledDays} días que no avanza)`);

/**
 * The daily email: the same questions and words as Pendientes, the tasks the companion gave, who offered a
 * hand on the board, a button to open the app, and the way out.
 */
export function buildDigestMail({ name, reminders, tasks = [], hands = [], appUrl, unsubscribeUrl }: DigestMailInput): { subject: string; text: string; html: string } {
  const subject = subjectFor(reminders.length, tasks.length, hands);
  const first = name.trim().split(/\s+/)[0] ?? "";
  const greeting = first ? `Hola ${first},` : "Hola,";
  const intro = reminders.length
    ? "Hay novedades en tus postulaciones que te conviene responder. Te lleva un toque:"
    : tasks.length
      ? "Tu acompañante te dejó tareas para seguir avanzando:"
      : "Te dejaron un papelito en el corcho de la comunidad:";
  const items = reminders.map((r) => ({ question: questionFor(r), context: contextFor(r) }));
  const tasksTitle = "Tareas de tu acompañante:";
  const handsTitle = "Te dan una mano en el corcho:";
  const pending = reminders.length + tasks.length > 0;
  // Straight to the board when that is all there is.
  const link = pending ? appUrl : `${appUrl}?tab=comunidad`;
  const action = !pending
    ? `Leelo en Comunidad: ${link}`
    : reminders.length ? `Respondelas en Pendientes: ${appUrl}` : `Mirá tus tareas en el Resumen: ${appUrl}`;
  const button = !pending ? "Leer en el corcho" : reminders.length ? "Responder en Pendientes" : "Ver mis tareas";

  const text = [
    greeting,
    "",
    intro,
    "",
    ...items.map((i) => `- ${i.question} (${i.context})`),
    ...(reminders.length && tasks.length ? ["", tasksTitle] : []),
    ...tasks.map((t) => `- ${taskLine(t)}`),
    ...(pending && hands.length ? ["", handsTitle] : []),
    ...hands.map((h) => `- ${h.helper}, por tu nota: ${h.text}`),
    "",
    action,
    "",
    `Si no querés recibir estos emails: ${unsubscribeUrl}`,
  ].join("\n");

  const safeApp = escapeHtml(link);
  const safeUnsubscribe = escapeHtml(unsubscribeUrl);
  const list = (lis: string[]) => (lis.length ? `<ul style="margin:0 0 24px;padding-left:20px;line-height:1.4">${lis.join("")}</ul>` : "");
  const questionsHtml = list(
    items.map(
      (i) =>
        `<li style="margin:0 0 12px"><strong>${escapeHtml(i.question)}</strong><br><span style="font-size:13px;color:#4c4c4c">${escapeHtml(i.context)}</span></li>`,
    ),
  );
  const tasksHtml = list(
    tasks.map(
      (t) =>
        `<li style="margin:0 0 12px"><strong>${escapeHtml(t.title)}</strong>${
          t.stalledDays === null ? "" : `<br><span style="font-size:13px;color:#4c4c4c">Hace ${t.stalledDays} días que no avanza</span>`
        }</li>`,
    ),
  );
  const handsHtml = list(
    hands.map(
      (h) =>
        `<li style="margin:0 0 12px"><strong>${escapeHtml(h.helper)}</strong><br><span style="font-size:13px;color:#4c4c4c">Por tu nota: ${escapeHtml(h.text)}</span></li>`,
    ),
  );
  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#1e1e1e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:100%;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<h1 style="margin:0 0 16px;font-size:20px">Deploy your Career</h1>
<p style="margin:0 0 8px;line-height:1.5">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(intro)}</p>
${questionsHtml}${reminders.length && tasks.length ? `<p style="margin:0 0 8px;font-weight:bold">${escapeHtml(tasksTitle)}</p>` : ""}${tasksHtml}${pending && hands.length ? `<p style="margin:0 0 8px;font-weight:bold">${escapeHtml(handsTitle)}</p>` : ""}${handsHtml}
<p style="margin:0 0 24px"><a href="${safeApp}" style="display:inline-block;background:#253ff6;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px">${button}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#4c4c4c;line-height:1.5">Te escribimos solo cuando aparece algo nuevo. <a href="${safeUnsubscribe}" style="color:#4c4c4c">No quiero recibir estos emails</a>.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
