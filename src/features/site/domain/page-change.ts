import { toneOfPath } from "./services";
import type { SkinTone } from "./tones";

export interface PageChange {
  /** Path, query and hash to go to. */
  href: string;
  path: string;
  tone: SkinTone;
}

/** The change of page a link asks for, or `null` when it leaves the site or stays on the same page. */
export function pageChangeOf(link: URL, current: URL): PageChange | null {
  if (link.origin !== current.origin || link.pathname === current.pathname) return null;
  const tone = toneOfPath(link.pathname);
  if (!tone || !toneOfPath(current.pathname)) return null;
  return { href: link.pathname + link.search + link.hash, path: link.pathname, tone };
}
