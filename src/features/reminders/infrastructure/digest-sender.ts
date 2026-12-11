import "server-only";
import nodemailer from "nodemailer";
import { readSmtpEnv } from "@/features/auth/infrastructure/smtp-env";
import type { DigestMessage } from "./digest-service";

/** SMTP when configured (the same mailbox as the sign-in links), otherwise the console for local dev. */
export function createDigestSender(): (message: DigestMessage) => Promise<void> {
  const smtp = readSmtpEnv();
  if (!smtp) {
    return async (message) => {
      console.info(`[reminder-digest] to ${message.to}: ${message.subject}\n${message.text}`);
    };
  }
  const mailer = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
  });
  return async ({ to, subject, text, html, unsubscribeUrl }) => {
    await mailer.sendMail({
      from: smtp.from,
      to,
      subject,
      text,
      html,
      headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  };
}
