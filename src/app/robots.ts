import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/features/site/domain/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
