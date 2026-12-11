/** Longest suggestion a member can send. */
export const MAX_SUGGESTION = 1000;

/** Suggestions one member can send in a day, so a stuck button or a script cannot flood the inbox. */
export const MAX_SUGGESTIONS_PER_DAY = 10;

/** The text to save (trimmed), or `invalid` when it is empty or too long. */
export function validateSuggestion(text: unknown): string | "invalid" {
  if (typeof text !== "string") return "invalid";
  const body = text.trim();
  return body && body.length <= MAX_SUGGESTION ? body : "invalid";
}
