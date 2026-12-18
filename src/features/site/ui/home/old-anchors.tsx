"use client";

import { useEffect } from "react";
import { newHomeOf } from "../../domain/old-anchors";

/** Sends links to sections of the old home to the page that has them now. */
export function OldAnchors() {
  useEffect(() => {
    const address = newHomeOf(window.location.hash);
    if (address) window.location.replace(address);
  }, []);
  return null;
}
