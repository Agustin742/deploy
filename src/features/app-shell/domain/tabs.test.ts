import { describe, expect, it } from "vitest";
import { blank } from "@/features/state/domain/state";
import { initialsOf, isTabId, mobileGroups, navGroups, resolveTab, visibleTabs, whoLine, type NavGroup } from "./tabs";

const ids = (mods: Partial<ReturnType<typeof blank>["mods"]> = {}) =>
  visibleTabs({ ...blank().mods, ...mods }).map((t) => t.id);

describe("visibleTabs", () => {
  it("lists the base tabs in the legacy order", () => {
    expect(ids()).toEqual([
      "resumen",
      "plan",
      "postulaciones",
      "nueva",
      "red",
      "visibilidad",
      "analisis",
      "cv",
      "busqueda",
      "agenda",
      "sugerencias",
      "tareas",
      "eventos",
      "comunidad",
      "mi-plan",
    ]);
  });

  it("adds Empleadores and Experimentos after Visibilidad only when their modules are on", () => {
    expect(ids({ empleadores: true })).toContain("empleadores");
    expect(ids({ experimentos: true })).not.toContain("empleadores");
    const all = ids({ empleadores: true, experimentos: true });
    expect(all.slice(5, 9)).toEqual(["visibilidad", "empleadores", "experimentos", "analisis"]);
  });

  it("uses the legacy Spanish labels", () => {
    const labels = visibleTabs({ ...blank().mods, empleadores: true }).map((t) => t.label);
    expect(labels).toContain("Búsqueda diaria");
    expect(labels).toContain("Cargar postulación");
    expect(labels).toContain("Empleadores");
  });
});

describe("navigation groups", () => {
  const mods = (patch: Partial<ReturnType<typeof blank>["mods"]> = {}) => ({ ...blank().mods, ...patch });
  const shape = (groups: NavGroup[]) => groups.map((g) => [g.label, g.tabs.map((t) => t.id)]);

  it("groups the member's sections by what they are for", () => {
    expect(shape(navGroups(mods()))).toEqual([
      ["Inicio", ["resumen"]],
      ["Mi búsqueda", ["postulaciones", "analisis", "busqueda"]],
      ["Mi desarrollo", ["plan", "cv", "red", "visibilidad"]],
      ["Eventos", ["eventos"]],
      ["Comunidad", ["comunidad"]],
      ["Mi acompañante", ["tareas", "agenda"]],
    ]);
  });

  it("adds Empleadores and Experimentos to Mi búsqueda only while their modules are on", () => {
    expect(navGroups(mods({ empleadores: true, experimentos: true }))[1].tabs.map((t) => t.id)).toEqual([
      "postulaciones",
      "analisis",
      "busqueda",
      "empleadores",
      "experimentos",
    ]);
  });

  it("fits the bottom bar: Eventos goes inside Comunidad, and staff keep a single Comunidad", () => {
    const bar = (staff: boolean) => mobileGroups(navGroups(mods(), staff)).map((g) => [g.short, g.tabs.map((t) => t.label)]);
    expect(bar(false).slice(3)).toEqual([["Comunidad", ["Personas", "Eventos"]], ["Mentoría", ["Tareas", "Agenda"]]]);
    expect(bar(true).slice(3)).toEqual([["Comunidad", ["Comunidad"]]]);
  });

  it("never lists the new-application view, Sugerencias or Mi plan in the groups", () => {
    const ids = navGroups(mods({ empleadores: true, experimentos: true })).flatMap((g) => g.tabs.map((t) => t.id));
    expect(ids).not.toContain("nueva");
    expect(ids).not.toContain("sugerencias");
    expect(ids).not.toContain("mi-plan");
  });

  it("leaves Eventos and Mi acompañante out for owners and admins, who have them in the admin panel", () => {
    expect(navGroups(mods(), true).map((g) => g.label)).toEqual(["Inicio", "Mi búsqueda", "Mi desarrollo", "Comunidad"]);
    expect(resolveTab("sugerencias", blank().mods, true)).toBe("resumen");
    expect(resolveTab("eventos", blank().mods, true)).toBe("resumen");
    expect(resolveTab("sugerencias", blank().mods)).toBe("sugerencias");
  });
});

describe("resolveTab", () => {
  it("keeps a visible tab", () => {
    expect(resolveTab("red", blank().mods)).toBe("red");
  });

  it("falls back to Resumen when the tab is hidden", () => {
    expect(resolveTab("empleadores", blank().mods)).toBe("resumen");
    expect(resolveTab("empleadores", { ...blank().mods, empleadores: true })).toBe("empleadores");
  });
});

describe("whoLine", () => {
  it("asks for the CV when there is no name", () => {
    expect(whoLine({ name: "", headline: "" })).toBe("Cargá tu CV para ver tu nombre");
  });

  it("joins name and headline", () => {
    expect(whoLine({ name: "Ana Pérez", headline: "Frontend" })).toBe("Ana Pérez · Frontend");
  });

  it("shows the headline after the placeholder when only the headline exists", () => {
    expect(whoLine({ name: "", headline: "Frontend" })).toBe("Cargá tu CV para ver tu nombre · Frontend");
  });
});

describe("initialsOf", () => {
  it("takes up to two initials", () => {
    expect(initialsOf("ana pérez gómez")).toBe("AP");
    expect(initialsOf("  Ana ")).toBe("A");
  });

  it("is empty without a name", () => {
    expect(initialsOf("")).toBe("");
  });

  it("falls back to the email's first letter without a name", () => {
    expect(initialsOf("", "maria.lopez@example.com")).toBe("M");
    expect(initialsOf("  ", "  juan@example.com")).toBe("J");
  });

  it("prefers the name over the email", () => {
    expect(initialsOf("Ana Pérez", "zeta@example.com")).toBe("AP");
  });
});

describe("isTabId", () => {
  it("recognizes every tab id, including the optional ones", () => {
    expect(isTabId("busqueda")).toBe(true);
    expect(isTabId("empleadores")).toBe(true);
    expect(isTabId("experimentos")).toBe(true);
    expect(isTabId("agenda")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isTabId("")).toBe(false);
    expect(isTabId("settings")).toBe(false);
  });
});
