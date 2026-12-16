/** Longest image accepted, as base64. The browser shrinks it well below this before sending. */
export const MAX_IMAGE = 1_500_000;

/** The base64 of a JPEG data URL, or null for anything else (the browser always sends a JPEG). */
export function jpegData(dataUrl: unknown): string | null {
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_IMAGE) return null;
  const data = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl)?.[1];
  // Every JPEG starts with the bytes FF D8 FF, which are "/9j/" in base64.
  return data?.startsWith("/9j/") ? data : null;
}
