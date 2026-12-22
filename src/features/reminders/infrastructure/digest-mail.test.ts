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
  it("tells who offered a hand on the board, alone or with the rest, without repeating a name", () => {
    const hands = [{ helper: "Beto", text: "¿Cómo pregunto el <sueldo>?" }, { helper: "Caro", text: "Otra" }, { helper: "Beto", text: "Otra" }];
    const alone = buildDigestMail({ ...input, reminders: [], hands });
    expect(alone.subject).toBe("Beto y Caro te dan una mano en el corcho");
    expect(alone.text).toContain("- Beto, por tu nota: ¿Cómo pregunto el <sueldo>?");
    expect(alone.text).toContain("https://somosdeploy.com/app?tab=comunidad");
    expect(alone.html).toContain("el &lt;sueldo&gt;?");
    const both = buildDigestMail({ ...input, hands: hands.slice(0, 1) });
    expect(both.subject).toBe("Beto te da una mano. Tenés 2 preguntas pendientes en Deploy your Career");
    expect(both.text).toContain("Te dan una mano en el corcho:");
  });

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

  it("lists the companion's tasks, saying which ones stalled, with a subject that counts both", () => {
    const mail = buildDigestMail({
      ...input,
      tasks: [
        { taskId: 7, title: "Hablar con <5> personas", stalledDays: null, keys: [] },
        { taskId: 8, title: "Actualizar el titular", stalledDays: 6, keys: [] },
      ],
    });
    expect(mail.subject).toBe("Tenés 2 preguntas y 2 tareas pendientes en Deploy your Career");
    expect(mail.text).toContain("Tareas de tu acompañante:");
    expect(mail.text).toContain("- Hablar con <5> personas");
    expect(mail.text).toContain("- Actualizar el titular (hace 6 días que no avanza)");
    expect(mail.html).toContain("Hablar con &lt;5&gt; personas");
  });

  it("speaks only of tasks when there are no questions", () => {
    const mail = buildDigestMail({ ...input, reminders: [], tasks: [{ taskId: 7, title: "Hablar con 5 personas", stalledDays: null, keys: [] }] });
    expect(mail.subject).toBe("Tenés 1 tarea pendiente en Deploy your Career");
    expect(mail.text).not.toContain("Hay novedades en tus postulaciones");
    expect(mail.text).toContain("Mirá tus tareas en el Resumen: https://somosdeploy.com/app");
    expect(mail.html).toContain("Ver mis tareas");
  });

  it("escapes what the member typed in the html", () => {
    const { html } = buildDigestMail(input);
    expect(html).toContain("&lt;Acme &amp; Co&gt;");
    expect(html).not.toContain("<Acme");
    expect(html).toContain('href="https://somosdeploy.com/app"');
    expect(html).toContain('href="https://somosdeploy.com/api/reminders/unsubscribe?u=u1&amp;t=abc"');
  });
});
