import Link from "next/link";
import { SignOutButton } from "@/features/auth/ui/sign-out-button";
import { whatsappUrl } from "@/features/offer/domain/contact";
import { Button, Notice } from "@/shared/ui/primitives";
import { btnPrimary, panel, smallMuted } from "@/shared/ui/styles";
import type { EndedAccess } from "../domain/ended-access";
import { PRICES_PATH } from "../domain/paths";

const DATE = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

function words(ended: EndedAccess): { title: string; text: string } {
  if (ended.reason === "coach") {
    return { title: "El acceso de tu coach terminó", text: "Entrabas a través de tu coach, así que el tuyo terminó también. Escribinos y te ayudamos a seguir por tu cuenta." };
  }
  if (ended.charging === "waiting") {
    return { title: "Estamos esperando tu pago", text: "Mercado Pago nos avisa cuando lo confirme y ahí vas a poder entrar. No hace falta que pagues de nuevo." };
  }
  const title = `Tu acceso terminó el ${DATE.format(new Date(ended.endedAt))}`;
  return ended.charging === "unpaid"
    ? { title, text: "No pudimos cobrar tu suscripción, que sigue activa. Si Mercado Pago logra cobrarla, vas a poder entrar de nuevo. Para elegir otra opción, primero cancelala." }
    : { title, text: "Podés volver cuando quieras y seguir donde dejaste." };
}

export interface EndedAccessViewProps {
  email: string;
  ended: EndedAccess;
  busy: boolean;
  cancelFailed: boolean;
  onCancel: () => void;
}

export function EndedAccessView({ email, ended, busy, cancelFailed, onCancel }: EndedAccessViewProps) {
  const { title, text } = words(ended);
  return (
    <div className="mx-auto max-w-[420px] pt-12">
      <section className={panel}>
        <div aria-live="polite">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mt-2 text-muted">{text}</p>
          <p className="mt-2 font-medium">Tus datos están guardados.</p>
        </div>
        <div role="alert" className="mt-4 empty:hidden">
          {cancelFailed ? <Notice tone="warn">No pudimos cancelarla. Probá de nuevo en un rato: si se repite, escribinos.</Notice> : null}
        </div>
        <div className="mt-5">
          {ended.reason === "coach" ? (
            <a className={`${btnPrimary} w-full`} href={whatsappUrl("Hola, el acceso de mi coach a Deploy Your Career terminó y quiero seguir por mi cuenta.")} target="_blank" rel="noreferrer">
              Escribirnos por WhatsApp
            </a>
          ) : ended.charging === null ? (
            <Link className={`${btnPrimary} w-full`} href={PRICES_PATH}>
              Ver cómo seguir
            </Link>
          ) : (
            <Button className="w-full" busy={busy} onClick={onCancel}>
              {busy ? "Cancelando…" : "Cancelar suscripción"}
            </Button>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className={`min-w-0 break-words ${smallMuted}`}>Entraste con {email}</p>
          <SignOutButton />
        </div>
      </section>
    </div>
  );
}
