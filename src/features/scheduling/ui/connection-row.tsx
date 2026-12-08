import { Button } from "@/shared/ui/primitives";
import { btnPrimary, smallMuted } from "@/shared/ui/styles";

const OUTCOME_TEXT: ReadonlyMap<string, string> = new Map([
  ["connected", "Listo, conectamos tu Google Calendar."],
  ["disconnected", "Desconectamos tu Google Calendar."],
  ["error", "No pudimos conectar Google Calendar. Probá de nuevo."],
  ["missing_scope", "Google no nos dio todos los permisos. Al conectar, tildá los dos permisos de calendario."],
  ["not_configured", "El acceso con Google no está configurado en este entorno."],
]);

/**
 * One line: whether the recruiter's Google Calendar is connected, and the way to (dis)connect.
 * `outcome` is the `?calendar=` value the connect flow redirects back with; unknown values are ignored.
 */
export function ConnectionRow({ status, outcome }: { status: { googleEmail: string } | null; outcome: string | null }) {
  const outcomeText = outcome ? OUTCOME_TEXT.get(outcome) : undefined;
  const warn = outcome === "error" || outcome === "missing_scope" || outcome === "not_configured";
  return (
    <>
      {outcomeText ? (
        <div
          role="status"
          className="mb-3 rounded-card border border-[color-mix(in_srgb,var(--c)_30%,transparent)] bg-[color-mix(in_srgb,var(--c)_10%,transparent)] px-3 py-2.5 text-small"
          style={{ "--c": warn ? "var(--warn)" : "var(--info)" } as React.CSSProperties}
        >
          {outcomeText}
        </div>
      ) : null}
      <section aria-labelledby="calendar-connection" className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-line bg-surface px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id="calendar-connection" className="m-0 font-display text-base font-bold">
            Google Calendar
          </h2>
          <p className={`${smallMuted} m-0 break-all`}>{status ? `Conectado como ${status.googleEmail}` : "Sin conectar: sin esto los miembros no pueden reservar."}</p>
        </div>
        {status ? (
          <form method="post" action="/api/calendar/disconnect">
            <Button type="submit" variant="ghost" size="sm">
              Desconectar
            </Button>
          </form>
        ) : (
          <a className={`${btnPrimary} btn-sm`} href="/api/calendar/connect">
            Conectar Google Calendar
          </a>
        )}
      </section>
    </>
  );
}
