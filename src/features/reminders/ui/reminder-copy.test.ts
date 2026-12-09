import { describe, expect, it } from "vitest";
import type { Reminder } from "../domain/rules";
import { contextFor, questionFor } from "./reminder-copy";

const reminder = (patch: Partial<Reminder>): Reminder => ({ kind: "reply", appId: "a", empresa: "", puesto: "", estado: "Postulado", days: 8, ...patch });

describe("reminder copy without a company", () => {
  it("names the role instead, and 'esta postulación' when there is neither", () => {
    expect(questionFor(reminder({ puesto: "Frontend Dev" }))).toBe("¿Te respondieron de Frontend Dev?");
    expect(questionFor(reminder({}))).toBe("¿Te respondieron de esta postulación?");
  });

  it("leaves the role out of the context line when it is missing", () => {
    expect(contextFor(reminder({}))).toBe("Te postulaste hace 8 días");
  });
});
