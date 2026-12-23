import Link from "next/link";
import { ADMIN_PATH } from "@/features/admin-metrics/ui/admin-tabs";
import { Chip, EmptyState, Kpi, type Tone } from "@/shared/ui/primitives";
import type { Attention, AttentionKind, PaymentsReport, PaymentState } from "../domain/payments-report";
import { pesos } from "../domain/plans";

const DATE = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });
const dateLabel = (iso: string) => DATE.format(new Date(iso));

/** Payments listed; the totals and what needs attention look at all of them. */
const SHOWN = 100;

const STATE: Record<PaymentState, { label: string; tone: Tone }> = {
  paid: { label: "Cobrado", tone: "ok" },
  short: { label: "Pagó de menos", tone: "warn" },
  returned: { label: "Devuelto", tone: "neutral" },
  disputed: { label: "Contracargo", tone: "bad" },
  refused: { label: "Rechazado", tone: "neutral" },
  pending: { label: "Pendiente", tone: "info" },
};

const TODO: Record<AttentionKind, (item: Attention) => { title: string; text: string; inAccess?: true }> = {
  make_coach: ({ name }) => ({ title: "Falta pasar a coach", text: `Pagó "${name}" y sigue como usuario. En Accesos, tocá "Hacer admin".`, inAccess: true }),
  short: ({ name }) => ({ title: "Pagó menos que el precio", text: `Fue por "${name}" y no se le dio acceso. Devolvé el pago desde Mercado Pago.` }),
  needless: ({ name }) => ({ title: "Paga una suscripción que no necesita", text: `Se le cobra "${name}" pero su acceso no depende de ese pago. Puede cancelarla en Mi plan.` }),
  twice: () => ({ title: "Tiene más de una suscripción", text: "Se le cobra dos veces por mes. Escribile para confirmar cuál quiere dejar." }),
};

/** What came in through Mercado Pago, for the founders. First what waits for them. */
export function PaymentsReportView({ report }: { report: PaymentsReport }) {
  const { attention, month, payments } = report;
  return (
    <div className="mx-auto max-w-[920px] pt-6">
      <h1 className="text-2xl font-extrabold">Pagos</h1>
      <p className="mb-5 mt-1 max-w-[65ch] text-muted">Lo que se cobró por Mercado Pago. Solo lo ven los dueños.</p>

      {attention.length > 0 ? (
        <section aria-labelledby="payments-todo" className="mb-6">
          <h2 id="payments-todo" className="mb-2 text-section font-bold">
            Para resolver
          </h2>
          <ul className="m-0 list-none divide-y divide-line rounded-card border border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-surface p-0">
            {attention.map((item) => {
              const { title, text, inAccess } = TODO[item.kind](item);
              return (
                <li key={`${item.kind} ${item.email} ${item.name}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="font-semibold">{title}</div>
                    <div className="break-all text-small">{item.email}</div>
                    <p className="mt-1 max-w-[60ch] text-small text-muted">{text}</p>
                  </div>
                  {inAccess ? (
                    <Link href={ADMIN_PATH} className="btn btn-secondary btn-sm">
                      Ir a Accesos
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Kpi value={pesos(month.charged)} label="Cobrado este mes" />
        <Kpi value={pesos(Math.round(month.received))} label="Les queda después de la comisión" />
      </div>

      <h2 className="mb-2 text-section font-bold">Todos los pagos</h2>
      {payments.length === 0 ? (
        <EmptyState title="Todavía no hay pagos">Cuando alguien pague, aparece acá.</EmptyState>
      ) : (
        <>
          <ul className="m-0 list-none divide-y divide-line rounded-card border border-line bg-surface p-0">
            {payments.slice(0, SHOWN).map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <div className="break-all font-semibold">{payment.email}</div>
                  <div className="text-small text-muted">
                    {payment.name} · {dateLabel(payment.at)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`font-bold tabular-nums ${payment.state === "paid" ? "" : "text-muted"}`}>{pesos(payment.amount)}</div>
                  <div className="mt-1">
                    {payment.state === "paid" ? (
                      <span className="text-small tabular-nums text-muted">quedan {pesos(Math.round(payment.received))}</span>
                    ) : (
                      <Chip tone={STATE[payment.state].tone}>{STATE[payment.state].label}</Chip>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {payments.length > SHOWN ? <p className="mt-2 text-small text-muted">Se muestran los últimos {SHOWN}. El resto está en Mercado Pago.</p> : null}
        </>
      )}
    </div>
  );
}
