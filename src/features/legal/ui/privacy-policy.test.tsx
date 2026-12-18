// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SiteFooter } from "@/shared/ui/site-footer";
import { SitePage } from "@/features/site/ui/shell/site-page";
import { PrivacyPolicy } from "./privacy-policy";

afterEach(cleanup);

describe("PrivacyPolicy", () => {
  it("names the controller, the contact email and the country", () => {
    const { container } = render(<PrivacyPolicy />);
    expect(screen.getByRole("heading", { level: 1, name: "Política de privacidad" })).toBeTruthy();
    expect(container.textContent).toContain("Francisca Casas");
    expect(container.textContent).toContain("Argentina");
    for (const link of screen.getAllByRole("link", { name: "fcasas@somosdeploy.com" })) {
      expect(link.getAttribute("href")).toBe("mailto:fcasas@somosdeploy.com");
    }
  });

  it("states what the owner can and cannot see, the rights with their deadlines and the AAIP legend", () => {
    const { container } = render(<PrivacyPolicy />);
    const text = container.textContent ?? "";
    expect(text).toContain("Nunca ve el contenido");
    expect(text).toContain("10 días corridos");
    expect(text).toContain("5 días hábiles");
    expect(text).toContain("gratis cada seis meses");
    expect(text).toContain("en su carácter de Órgano de Control de la Ley N° 25.326");
  });
});

describe("privacy links", () => {
  it("are in the app footer and the footer of the public site", () => {
    render(<SiteFooter />);
    render(
      <SitePage sections={[]} motion={null} closing={null}>
        {null}
      </SitePage>,
    );
    const links = screen.getAllByRole("link", { name: /privacidad/i });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.getAttribute("href")).toBe("/privacidad");
  });
});
