import type { Reminder } from "../domain/rules";

const ago = (days: number) => (days === 1 ? "ayer" : `hace ${days} días`);

/** The question a reminder asks, in the member's words. */
export function questionFor(r: Reminder): string {
  const who = r.empresa.trim() || r.puesto.trim() || "esta postulación";
  switch (r.kind) {
    case "apply":
      return `¿Te postulaste a ${who}?`;
    case "reply":
      return `¿Te respondieron de ${who}?`;
    case "nudge":
      return `¿Les escribimos a ${who}?`;
    case "close":
      return `¿Cerramos ${who}?`;
    case "review":
      return `¿Hubo novedades de ${who}?`;
    case "interview":
      return `¿Cómo te fue en la entrevista con ${who}?`;
    case "afterInterview":
      return `¿Te dieron una respuesta de ${who}?`;
    case "test":
      return `¿Entregaste la prueba técnica de ${who}?`;
    case "testResult":
      return `¿Te respondieron por la prueba de ${who}?`;
    case "offer":
      return `¿Qué decidiste con la oferta de ${who}?`;
  }
}

/** Why the question comes now: the role, then how long it has been. */
export function contextFor(r: Reminder): string {
  const when = (() => {
    switch (r.kind) {
      case "apply":
        return `La guardaste ${ago(r.days)}`;
      case "reply":
        return `Te postulaste ${ago(r.days)}`;
      case "nudge":
        return `${r.days} días sin respuesta: un mensaje corto suele destrabar el proceso`;
      case "close":
        return `${r.days} días sin respuesta: podés cerrarla y enfocarte en otras`;
      case "review":
        return `En revisión desde ${ago(r.days)}`;
      case "interview":
        return `La entrevista fue ${ago(r.days)}`;
      case "afterInterview":
        return `Pasaron ${r.days} días desde la entrevista`;
      case "test":
        return `Te la pidieron ${ago(r.days)}`;
      case "testResult":
        return `Pasaron ${r.days} días desde la prueba`;
      case "offer":
        return `Te la hicieron ${ago(r.days)}`;
    }
  })();
  return r.puesto.trim() ? `${r.puesto.trim()} · ${when}` : when;
}
