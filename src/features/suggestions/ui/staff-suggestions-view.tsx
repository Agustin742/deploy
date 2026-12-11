import { EmptyState } from "@/shared/ui/primitives";
import type { StaffSuggestion } from "../infrastructure/suggestions-repository";

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" })
    .format(new Date(iso))
    .replace(".", "");

/** What members asked for, newest first, with who sent it so the staff can ask them more. */
export function StaffSuggestionsView({ suggestions, isOwner }: { suggestions: StaffSuggestion[]; isOwner: boolean }) {
  return (
    <div className="mx-auto max-w-[920px] pt-6">
      <h1 className="text-2xl font-extrabold">Sugerencias</h1>
      <p className="mb-5 mt-1 max-w-[65ch] text-muted">
        {isOwner
          ? "Lo que los usuarios piden que tenga la plataforma. Las envían desde la pestaña Sugerencias de la app."
          : "Lo que tus usuarios piden que tenga la plataforma. Las envían desde la pestaña Sugerencias de la app."}
      </p>
      {suggestions.length === 0 ? (
        <EmptyState title="Todavía no hay sugerencias">Cuando un usuario envíe una, aparece acá.</EmptyState>
      ) : (
        <ul className="m-0 list-none divide-y divide-line rounded-card border border-line bg-surface p-0">
          {suggestions.map((s) => (
            <li key={s.id} className="px-4 py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="break-all font-semibold">{s.name || s.email}</span>
                <span className="text-caption text-muted">
                  {s.name ? `${s.email} · ` : ""}
                  {dateLabel(s.createdAt)}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line">{s.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
