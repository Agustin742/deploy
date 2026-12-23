import { Dialog } from "@/shared/ui/dialog";
import { Button, Card, Chip, Notice, PageHead, type Tone } from "@/shared/ui/primitives";
import { panel, smallMuted } from "@/shared/ui/styles";
import { goesOn, type MyPlan, type SubscriptionState } from "../domain/my-plan";
import { pesos } from "../domain/plans";

const DATE = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });
const dateLabel = (iso: string) => DATE.format(new Date(iso));

const STATE: Record<SubscriptionState, { label: string; tone: Tone }> = {
  free: { label: "Tiempo gratis", tone: "info" },
  active: { label: "Al día", tone: "ok" },
  due: { label: "Cobro en camino", tone: "info" },
  late: { label: "Cobro pendiente", tone: "warn" },
  starting: { label: "Empezando", tone: "info" },
  paused: { label: "En pausa", tone: "warn" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

type Subscription = NonNullable<MyPlan["subscription"]>;

/** The one date that matters now, and what happens that day. */
function headline({ accessUntil, subscription }: MyPlan): { title: string; text: string } {
  if (subscription && goesOn(subscription.state)) return subscriptionHeadline(subscription, accessUntil);
  if (!accessUntil) return { title: "Tu acceso está activo", text: "No tiene fecha de vencimiento y no tenés nada que pagar." };
  const title = `Podés entrar hasta el ${dateLabel(accessUntil)}`;
  return { title, text: subscription ? "Cancelaste la suscripción: no te vamos a cobrar más. Tus datos quedan guardados." : "No se te cobra nada de forma automática. Tus datos quedan guardados." };
}

function subscriptionHeadline({ state, amount, paidUntil }: Subscription, accessUntil: string | null): { title: string; text: string } {
  const price = pesos(amount);
  if (state === "due") return { title: "Estamos esperando el cobro de este mes", text: `Son ${price}. Mercado Pago puede demorar unas horas. No tenés que hacer nada: podés seguir entrando.` };
  if (state === "late") {
    return {
      title: "No pudimos cobrar este mes",
      text: `Mercado Pago va a probar de nuevo. Revisá que tu medio de pago tenga saldo.${accessUntil ? ` Podés seguir entrando hasta el ${dateLabel(accessUntil)}.` : ""}`,
    };
  }
  if (state === "paused") return { title: "Tu suscripción está en pausa", text: `Mercado Pago dejó de cobrarla.${accessUntil ? ` Podés entrar hasta el ${dateLabel(accessUntil)}.` : ""}` };
  if (state === "starting" || !paidUntil) return { title: "Estamos esperando tu primer pago", text: "Mercado Pago nos avisa cuando lo confirme. No hace falta que pagues de nuevo." };
  return state === "free"
    ? { title: `El primer cobro es el ${dateLabel(paidUntil)}`, text: `Hasta ese día es gratis. Después son ${price} por mes.` }
    : { title: `El próximo cobro es el ${dateLabel(paidUntil)}`, text: `Son ${price}, y se cobran solos una vez por mes.` };
}

/** Never promises time that is already over. */
function afterCancelText(openAfterCancel: string | null): string {
  if (!openAfterCancel) return "Vas a poder seguir entrando.";
  return new Date(openAfterCancel) > new Date() ? `Vas a poder entrar hasta el ${dateLabel(openAfterCancel)}.` : "Tu acceso termina ahora, porque el último mes no está pago.";
}

export interface MyPlanViewProps {
  /** Null while loading or when loading failed. */
  plan: MyPlan | null;
  loadFailed: boolean;
  /** The question before cancelling is open. */
  asking: boolean;
  busy: boolean;
  cancelFailed: boolean;
  onRetry: () => void;
  onAsk: () => void;
  onKeep: () => void;
  onCancel: () => void;
}

export function MyPlanView({ plan, loadFailed, asking, busy, cancelFailed, onRetry, onAsk, onKeep, onCancel }: MyPlanViewProps) {
  return (
    <>
      <PageHead title="Mi plan">Hasta cuándo tenés acceso, qué se te cobra y qué pagaste.</PageHead>
      {plan ? (
        <PlanDetail plan={plan} onAsk={onAsk} />
      ) : loadFailed ? (
        <div role="alert" className="text-muted">
          <p>No pudimos cargar tu plan.</p>
          <Button className="mt-2" onClick={onRetry}>
            Reintentar
          </Button>
        </div>
      ) : (
        <p className="text-muted">Cargando…</p>
      )}
      <Dialog open={asking && Boolean(plan?.subscription)} labelledBy="cancel-plan-title" onClose={onKeep}>
        <div className="p-6">
          <h3 id="cancel-plan-title" className="text-section font-bold">
            ¿Cancelar la suscripción?
          </h3>
          <p className="mt-2">No te vamos a cobrar más. {afterCancelText(plan?.subscription?.openAfterCancel ?? null)}</p>
          <p className={`mt-2 ${smallMuted}`}>Tus datos quedan guardados. Si cambiás de idea, vas a tener que suscribirte de nuevo.</p>
          <div role="alert" className="mt-3 empty:hidden">
            {cancelFailed ? <Notice tone="warn">No pudimos cancelarla. Probá de nuevo en un rato: si se repite, escribinos.</Notice> : null}
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button data-autofocus onClick={onKeep} disabled={busy}>
              Seguir con mi plan
            </Button>
            <Button variant="danger" busy={busy} onClick={onCancel}>
              {busy ? "Cancelando…" : "Cancelar suscripción"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function PlanDetail({ plan, onAsk }: { plan: MyPlan; onAsk: () => void }) {
  const { subscription, payments } = plan;
  const { title, text } = headline(plan);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card level="hero">
        <div aria-live="polite">
          {subscription ? (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className={smallMuted}>{subscription.name}</span>
              <Chip tone={STATE[subscription.state].tone}>{STATE[subscription.state].label}</Chip>
            </div>
          ) : null}
          <h3 className="text-title font-extrabold">{title}</h3>
          <p className="mt-2 text-muted">{text}</p>
        </div>
        {subscription && goesOn(subscription.state) ? (
          <Button className="mt-5" onClick={onAsk}>
            Cancelar suscripción
          </Button>
        ) : null}
      </Card>
      <section className={panel} aria-labelledby="my-payments-title">
        <h3 id="my-payments-title" className="mb-2 text-base font-bold">
          Lo que pagaste
        </h3>
        {payments.length === 0 ? (
          <p className={smallMuted}>Todavía no hay pagos.</p>
        ) : (
          <ul>
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-3 border-t border-line py-2.5 first:border-t-0">
                <div className="min-w-0">
                  <div className="font-medium">{payment.name}</div>
                  <div className={smallMuted}>
                    {dateLabel(payment.paidAt)}
                    {payment.returned ? " · Devuelto" : ""}
                  </div>
                </div>
                <span className={`shrink-0 font-bold tabular-nums ${payment.returned ? "text-muted line-through" : ""}`}>{pesos(payment.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
