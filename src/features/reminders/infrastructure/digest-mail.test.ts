import { describe, expect, it } from "vitest";
import type { Reminder } from "../domain/rules";
import { buildDigestMail } from "./digest-mail";

const reminder = (over: Partial<Reminder> = {}): Reminder => ({
  kind: "reply",
  appId: "a1",
  empresa: "Globant",
  puesto: "Frontend",
  estado: "Postulado",
  days: 7,
  ...over,
});

const input = {
  name: "Ana Pérez",
  reminders: [reminder(), reminder({ kind: "offer", appId: "a2", empresa: "<Acme & Co>", days: 3 })],
  appUrl: "https://somosdeploy.com/app",
  unsubscribeUrl: "https://somosdeploy.com/api/reminders/unsubscribe?u=u1&t=abc",
};

describe("buildDigestMail", () => {
  it("asks the pending questions with the same words as Pendientes", () => {
    const mail = buildDigestMail(input);
    expect(mail.subject).toBe("Tenés 2 preguntas pendientes en Deploy your Career");
    expect(mail.text).toContain("Hola Ana,");
    expect(mail.text).toContain("¿Te respondieron de Globant?");
    expect(mail.text).toContain("¿Qué decidiste con la oferta de <Acme & Co>?");
    expect(mail.text).toContain("https://somosdeploy.com/app");
    expect(mail.text).toContain(input.unsubscribeUrl);
  });

  it("uses the singular for one question and a plain greeting without a name", () => {
    const mail = buildDigestMail({ ...input, name: " ", reminders: [reminder()] });
    expect(mail.subject).toBe("Tenés 1 pregunta pendiente en Deploy your Career");
    expect(mail.text.startsWith("Hola,")).toBe(true);
  });

  it("escapes what the member typed in the html", () => {
    const { html } = buildDigestMail(input);
    expect(html).toContain("&lt;Acme &amp; Co&gt;");
    expect(html).not.toContain("<Acme");
    expect(html).toContain('href="https://somosdeploy.com/app"');
    expect(html).toContain('href="https://somosdeploy.com/api/reminders/unsubscribe?u=u1&amp;t=abc"');
  });
});
