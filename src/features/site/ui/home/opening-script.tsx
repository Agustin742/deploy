"use client";

import { useSyncExternalStore } from "react";
import { OPENING_SCRIPT } from "./opening";

const never = () => () => {};

/**
 * Runs while the browser reads the page, before it paints. It is only part of the HTML of the server: coming from
 * another page of the app there is no opening, and React would not run the script anyway.
 */
export function OpeningScript() {
  const fromServer = useSyncExternalStore(never, () => false, () => true);
  return fromServer ? <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} /> : null;
}
