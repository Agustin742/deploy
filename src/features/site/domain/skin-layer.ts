/** Place of a section in the page, in pixels. */
export interface Box {
  top: number;
  height: number;
}

export interface LayerPlace {
  /** Rows of the screen the section takes, in pixels. */
  top: number;
  bottom: number;
  /** How far the section went up since it filled the screen, in shader units. Its skin goes with it. */
  lift: number;
}

/**
 * Where the skin of a section is painted, or `null` when the section is out of the screen. A pinned section is longer
 * than the screen: its skin stays until the section ends.
 */
export function placeLayer(box: Box, scroll: number, screen: { height: number; unit: number }, pinned = false): LayerPlace | null {
  const top = Math.max(0, box.top - scroll);
  const bottom = Math.min(screen.height, box.top + box.height - scroll);
  if (bottom <= top) return null;
  const stay = pinned ? Math.max(0, box.height - screen.height) : 0;
  const past = scroll - box.top;
  return { top, bottom, lift: (past - Math.min(stay, Math.max(0, past))) / screen.unit };
}
