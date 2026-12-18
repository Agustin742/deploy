import { describe, expect, it } from "vitest";
import { pageChangeOf } from "./page-change";

const change = (link: string, current = "/") =>
  pageChangeOf(new URL(link, "https://somosdeploy.com"), new URL(current, "https://somosdeploy.com"));

describe("pageChangeOf", () => {
  it("takes the colour of the page ahead", () => {
    expect(change("/negocios")).toEqual({ href: "/negocios", path: "/negocios", tone: "lime" });
    expect(change("/#nosotros", "/personal")).toEqual({ href: "/#nosotros", path: "/", tone: "blue" });
  });

  it.each([
    ["a section of the same page", "/empleo#precios", "/empleo"],
    ["the tool", "/app", "/"],
    ["a page with its own look", "/privacidad", "/"],
    ["another site", "https://wa.me/1", "/"],
    ["a click outside the site", "/negocios", "/privacidad"],
  ])("leaves %s alone", (_, link, current) => {
    expect(change(link, current)).toBeNull();
  });
});
