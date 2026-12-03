import { isTabId, type TabId } from "../domain/tabs";

const PARAM = "tab";

/** Tab named by the current URL (`?tab=...`), or null when absent or unknown. Reads `window.location` directly: no Suspense needed. */
export function tabFromLocation(): TabId | null {
  const value = new URLSearchParams(window.location.search).get(PARAM);
  return value && isTabId(value) ? value : null;
}

/**
 * Reflects the active tab in the URL so a reload or a return from /app/admin lands on it.
 * Uses replaceState, not pushState: switching tabs is in-page navigation, and one history entry per tab
 * would make Back walk through every tab instead of leaving the app.
 */
export function writeTabToLocation(tab: TabId): void {
  const url = new URL(window.location.href);
  url.searchParams.set(PARAM, tab);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}
