import type { MetadataRoute } from "next";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { absoluteUrl, PUBLIC_PAGES } from "@/features/site/domain/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [...PUBLIC_PAGES.map(({ path }) => path), PRIVACY_PATH].map((path) => ({ url: absoluteUrl(path) }));
}
