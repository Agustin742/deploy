import { describe, expect, it } from "vitest";
import { MAX_STEPS, mergeSteps, parseSteps, TASK_LIMITS, validateTaskInput } from "./task";

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};

describe("validateTaskInput", () => {
  it("trims the fields and drops empty steps", () => {
    expect(
      validateTaskInput({
        title: "  Hablar con 5 personas  ",
        description: " De tu red, sobre roles de QA ",
        wantsDeliverable: true,
        steps: [{ text: " Elegir a quiénes " }, { text: "   " }, { id: "a", text: "Escribirles" }],
      }),
    ).toEqual({
      title: "Hablar con 5 personas",
      description: "De tu red, sobre roles de QA",
      wantsDeliverable: true,
      steps: [{ text: "Elegir a quiénes" }, { id: "a", text: "Escribirles" }],
    });
  });

  it("needs a title and keeps every field within its limit", () => {
    const base = { title: "Tarea", description: "", wantsDeliverable: false, steps: [] };
    expect(validateTaskInput({ ...base, title: "  " })).toBe("invalid_title");
    expect(validateTaskInput({ ...base, title: "a".repeat(TASK_LIMITS.title + 1) })).toBe("invalid_title");
    expect(validateTaskInput({ ...base, description: "a".repeat(TASK_LIMITS.description + 1) })).toBe("invalid_description");
    expect(validateTaskInput({ ...base, steps: [{ text: "a".repeat(TASK_LIMITS.step + 1) }] })).toBe("invalid_steps");
    expect(validateTaskInput({ ...base, steps: Array.from({ length: MAX_STEPS + 1 }, () => ({ text: "paso" })) })).toBe("invalid_steps");
    expect(validateTaskInput({ ...base, wantsDeliverable: "sí" })).toBe("invalid_title");
    expect(validateTaskInput(null)).toBe("invalid_title");
  });
});

describe("mergeSteps", () => {
  it("keeps the tick of steps that stay, even renamed, and starts new steps unticked", () => {
    const previous = [
      { id: "a", text: "Elegir a quiénes", done: true },
      { id: "b", text: "Escribirles", done: true },
      { id: "c", text: "Anotar respuestas", done: false },
    ];
    expect(mergeSteps(previous, [{ id: "b", text: "Escribirles por LinkedIn" }, { text: "Agendar café" }, { id: "zz", text: "Id ajeno" }], ids())).toEqual([
      { id: "b", text: "Escribirles por LinkedIn", done: true },
      { id: "new-1", text: "Agendar café", done: false },
      { id: "new-2", text: "Id ajeno", done: false },
    ]);
  });
});

describe("parseSteps", () => {
  it("reads the stored list and skips anything malformed", () => {
    expect(parseSteps('[{"id":"a","text":"Uno","done":true},{"id":2},"x"]')).toEqual([{ id: "a", text: "Uno", done: true }]);
    expect(parseSteps("no es json")).toEqual([]);
    expect(parseSteps("")).toEqual([]);
  });
});
