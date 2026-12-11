import type { TaskStep } from "../domain/task";

/**
 * DD/MM in Argentina's time zone. Fixed on purpose: the staff page renders on the server first, and a zone
 * that depends on the machine would differ between the server and the browser.
 */
const DAY = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
export const dayLabel = (iso: string) => DAY.format(new Date(iso));

export const progressLabel = (steps: readonly TaskStep[]) => `${steps.filter((s) => s.done).length} de ${steps.length} pasos`;

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

/** What the member sent: a link opens in a new tab, anything else shows as text. */
export function Deliverable({ text }: { text: string }) {
  const value = text.trim();
  return isLink(value) ? (
    <a href={value} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-accent underline-offset-4 hover:underline">
      {value}
    </a>
  ) : (
    <span className="whitespace-pre-line">{value}</span>
  );
}
