import { expect, it } from "vitest";
import { newHomeOf } from "./old-anchors";

it("moves the sections of the old landing and leaves the new ones alone", () => {
  expect(newHomeOf("#acceso")).toBe("/empleo#precios");
  expect(newHomeOf("#mi-equipo-usa-ia")).toBe("/negocios#equipo");
  expect(newHomeOf("#nosotros")).toBeNull();
  expect(newHomeOf("#contacto")).toBeNull();
  expect(newHomeOf("")).toBeNull();
});
