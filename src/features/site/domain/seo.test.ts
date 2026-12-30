import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { homeStructuredData, pageMetadata, PUBLIC_PAGES, serviceStructuredData } from "./seo";

const PATHS = ["/", "/empleo", "/empleo/academy", "/negocios", "/personal", "/eventos"] as const;

describe("what a link shows when it is shared", () => {
  it.each(PATHS)("%s has its address, its title and a picture that exists", (path) => {
    const url = path === "/" ? "https://somosdeploy.com" : `https://somosdeploy.com${path}`;
    const { title, description, alternates, openGraph, twitter } = pageMetadata(path);
    expect(description).toBeTruthy();
    expect(alternates?.canonical).toBe(url);
    expect(openGraph).toMatchObject({ title, description, url, siteName: "Somos Deploy", locale: "es_AR", type: "website" });
    expect(twitter).toMatchObject({ card: "summary_large_image" });

    const [image] = openGraph?.images as { url: string; width: number; height: number; alt: string }[];
    expect(image).toMatchObject({ width: 1200, height: 630 });
    expect(image.alt).toBeTruthy();
    const file = join(process.cwd(), "public", new URL(image.url).pathname);
    expect(existsSync(file)).toBe(true);
    // WhatsApp leaves out the heavy ones.
    expect(statSync(file).size).toBeLessThan(300_000);
  });

  it("says in the title of the home what Somos Deploy does", () => {
    expect(pageMetadata("/").title).toBe("Somos Deploy · Desarrollo profesional y empresarial");
  });

  it("gives every page its own title and description", () => {
    expect(new Set(PUBLIC_PAGES.map(({ title }) => title)).size).toBe(PATHS.length);
    expect(new Set(PUBLIC_PAGES.map(({ description }) => description)).size).toBe(PATHS.length);
  });
});

describe("what a search engine finds", () => {
  it("lists every public page and nothing private in the sitemap", () => {
    expect(sitemap().map(({ url }) => url)).toEqual([
      "https://somosdeploy.com",
      ...PATHS.slice(1).map((path) => `https://somosdeploy.com${path}`),
      "https://somosdeploy.com/privacidad",
    ]);
  });

  it("opens the site, closes the tool and points to the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api/"] },
      sitemap: "https://somosdeploy.com/sitemap.xml",
    });
  });

  it("describes the organization and ties each service to it", () => {
    const [organization] = homeStructuredData()["@graph"];
    expect(organization).toMatchObject({ "@type": "Organization", name: "Somos Deploy", url: "https://somosdeploy.com" });
    expect(serviceStructuredData("/negocios")).toMatchObject({
      "@type": "Service",
      name: "Deploy Your Business",
      url: "https://somosdeploy.com/negocios",
      provider: { "@id": organization["@id"] },
    });
    expect(serviceStructuredData("/empleo/academy")).toMatchObject({ "@type": "Course", name: "Deploy Your Career Academy" });
  });
});
