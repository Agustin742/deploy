import Link from "next/link";
import { EmptyState } from "@/shared/ui/primitives";

export interface BoardMember {
  id: string;
  name: string;
  email: string;
  pending: number;
  done: number;
}

const countsLabel = ({ pending, done }: BoardMember): string => {
  if (pending === 0 && done === 0) return "Sin tareas";
  return `${pending} ${pending === 1 ? "pendiente" : "pendientes"} · ${done} ${done === 1 ? "hecha" : "hechas"}`;
};

/** The admin Tareas tab: every member the companion follows, with their tasks and a direct way to give one. */
export function TaskBoardView({ members }: { members: BoardMember[] }) {
  return (
    <>
      <h1 className="mb-1 mt-4 font-display text-xl font-bold">Tareas</h1>
      <p className="mb-5 text-small text-muted">Elegí a quién darle una tarea. Cada miembro ve las suyas en su pestaña Tareas.</p>
      {members.length === 0 ? (
        <EmptyState title="Todavía no tenés miembros asignados">Cuando te asignen miembros en Accesos, aparecen acá.</EmptyState>
      ) : (
        <ul className="m-0 list-none divide-y divide-line rounded-card border border-line bg-surface p-0">
          {members.map((m) => {
            const name = m.name.trim() || m.email;
            return (
              <li key={m.id} aria-label={name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0">
                  <div className="font-semibold">{name}</div>
                  <div className="text-small text-muted">{countsLabel(m)}</div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {m.pending + m.done > 0 ? (
                    <Link
                      href={`/app/admin/usuarios/${m.id}#tareas`}
                      aria-label={`Ver las tareas de ${name}`}
                      className="text-small font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      Ver tareas
                    </Link>
                  ) : null}
                  <Link href={`/app/admin/usuarios/${m.id}?nueva-tarea=1#tareas`} aria-label={`Darle una tarea a ${name}`} className="btn btn-secondary btn-sm">
                    Darle una tarea
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
