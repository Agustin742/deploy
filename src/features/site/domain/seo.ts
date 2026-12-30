import type { Metadata } from "next";
import { PUBLIC_ORIGIN } from "@/shared/config/public-origin";
import { ACADEMY_HERO } from "./academy-content";
import { BUSINESS_HERO } from "./business-content";
import { CAREER_HERO } from "./career-content";
import { HOME_HERO, HOME_STATEMENT } from "./home-content";
import { AGUSTIN, FRANCISCA, type Person } from "./people";
import { ACADEMY, SITE_SERVICES, type SiteService } from "./services";
import { YOURSELF_HERO } from "./yourself-content";

/** What search engines and shared links say about each public page. */

const SITE_NAME = "Somos Deploy";

interface PublicPage {
  path: string;
  title: string;
  description: string;
  /** Picture of the shared link, in public/site/og. They come from brand/kit.html. */
  image: { file: string; alt: string };
}

const serviceOf = (id: SiteService["id"]) => SITE_SERVICES.find((one) => one.id === id)!;

const servicePage = ({ name, path }: { name: string; path: string }, description: string, file: string): PublicPage => ({
  path,
  title: `${name} · ${SITE_NAME}`,
  description,
  image: { file, alt: name },
});

export const PUBLIC_PAGES = [
  {
    path: "/",
    title: `${SITE_NAME} · Desarrollo profesional y empresarial`,
    description: HOME_STATEMENT.lead,
    image: { file: "somos.jpg", alt: SITE_NAME },
  },
  servicePage(serviceOf("career"), CAREER_HERO.lead, "career.jpg"),
  servicePage(ACADEMY, ACADEMY_HERO.lead, "academy.jpg"),
  servicePage(serviceOf("business"), BUSINESS_HERO.lead, "business.jpg"),
  servicePage(serviceOf("yourself"), YOURSELF_HERO.lead, "yourself.jpg"),
  {
    path: "/eventos",
    title: `Eventos · ${SITE_NAME}`,
    description: "Charlas y encuentros de otros, de tecnología, recursos humanos y más, que junta Somos Deploy.",
    image: { file: "somos.jpg", alt: SITE_NAME },
  },
] satisfies PublicPage[];

export const absoluteUrl = (path: string): string => (path === "/" ? PUBLIC_ORIGIN : `${PUBLIC_ORIGIN}${path}`);

function pageAt(path: string): PublicPage {
  const page = PUBLIC_PAGES.find((one) => one.path === path);
  if (!page) throw new Error(`No public page at ${path}`);
  return page;
}

export function pageMetadata(path: string): Metadata {
  const { title, description, image } = pageAt(path);
  const url = absoluteUrl(path);
  const images = [{ url: absoluteUrl(`/site/og/${image.file}`), width: 1200, height: 630, alt: image.alt }];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, locale: "es_AR", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const ORGANIZATION_ID = `${PUBLIC_ORIGIN}/#organization`;

const personData = ({ name, profile }: Person) => ({
  "@type": "Person",
  name: name.join(" "),
  ...(profile && { sameAs: [profile.link.href] }),
});

export const homeStructuredData = () => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE_NAME,
      url: PUBLIC_ORIGIN,
      logo: absoluteUrl("/icon.png"),
      image: absoluteUrl("/site/og/somos.jpg"),
      slogan: HOME_HERO.title.join(" "),
      description: HOME_STATEMENT.lead,
      member: [FRANCISCA, AGUSTIN].map(personData),
    },
    {
      "@type": "WebSite",
      "@id": `${PUBLIC_ORIGIN}/#website`,
      name: SITE_NAME,
      url: PUBLIC_ORIGIN,
      inLanguage: "es-AR",
      publisher: { "@id": ORGANIZATION_ID },
    },
  ],
});

export function serviceStructuredData(path: string) {
  const { description, image } = pageAt(path);
  return {
    "@context": "https://schema.org",
    "@type": path === ACADEMY.path ? "Course" : "Service",
    name: image.alt,
    description,
    url: absoluteUrl(path),
    image: absoluteUrl(`/site/og/${image.file}`),
    provider: { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE_NAME, url: PUBLIC_ORIGIN },
  };
}
