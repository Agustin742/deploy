import Link from "next/link";
import type { ReactNode } from "react";
import { metricsHref } from "@/features/admin-metrics/ui/admin-tabs";
import { Notice } from "@/shared/ui/primitives";
import { Select } from "@/shared/ui/select";
import { btnGhost, btnGhostDanger, btnPrimary, btnSmall, input } from "@/shared/ui/styles";
import type { AdminError, AllowedEmailView } from "../domain/allowed-email-view";
import type { ListedRole, StaffRole } from "../domain/role";

export interface AccessAdminViewProps {
  /** Who is looking: owners manage everyone, admins only their own members. */
  viewer: StaffRole;
  owners: string[];
  emails: AllowedEmailView[];
  draft: string;
  draftRole: ListedRole;
  query: string;
  busy: boolean;
  error: AdminError | null;
  onDraftChange: (value: string) => void;
  onDraftRoleChange: (role: ListedRole) => void;
  onQueryChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (email: string) => void;
  onRoleChange: (email: string, role: ListedRole) => void;
  onMentorChange: (email: string, mentorEmail: string | null) => void;
}

const ERROR_COPY: Record<AdminError, string> = {
  forbidden: "No tenés permiso para hacer eso.",
  invalid_email: "Ese email no parece válido. Revisalo e intentá de nuevo.",
  invalid_role: "Ese rol no existe.",
  invalid_mentor: "Solo se puede asignar un usuario a un admin.",
  taken: "Ese email ya tiene acceso y lo acompaña otra persona.",
  coach_full: "Tu plan cubre hasta 10 personas. Para sumar a alguien más, primero quitá a otra.",
  still_charging: "Tiene una suscripción en Mercado Pago y no pudimos cancelarla, así que no cambiamos nada. Probá de nuevo en unos minutos.",
  failed: "No pudimos completar la acción. Intentá de nuevo.",
};

/** Lists longer than this get a search field. */
const SEARCH_FROM = 6;

/** Select value for the owner's own pool (a real email can never be empty). */
const OWNER_POOL = "";

const sinceLabel = (entry: AllowedEmailView) => {
  const [y, m, d] = entry.createdAt.slice(0, 10).split("-");
  return `Desde el ${d}/${m}/${y.slice(2)}`;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function RoleSwitch({ value, onChange }: { value: ListedRole; onChange: (role: ListedRole) => void }) {
  const options: Array<{ role: ListedRole; label: string }> = [
    { role: "member", label: "Usuario" },
    { role: "admin", label: "Admin" },
  ];
  return (
    <div role="group" aria-label="Rol" className="inline-flex h-11 shrink-0 rounded-full border border-line-strong bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.role}
          type="button"
          aria-pressed={value === o.role}
          onClick={() => onChange(o.role)}
          className={`cursor-pointer rounded-full px-4 text-small font-semibold transition-colors duration-150 motion-reduce:transition-none ${
            value === o.role ? "bg-ink text-bg" : "text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Initial({ email }: { email: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] font-display text-small font-extrabold text-accent"
    >
      {email[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** One person: who they are on the left, what you can do on the right; wraps under on narrow screens. */
function PersonRow({ email, meta, children }: { email: string; meta: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
      <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
        <Initial email={email} />
        <div className="min-w-0">
          <div className="break-all font-semibold">{email}</div>
          <div className="text-caption text-muted">{meta}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

function Group({ id, title, count, hint, children }: { id: string; title: string; count: number; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-display text-section font-bold">
          {title} <span className="font-sans text-body font-semibold tabular-nums text-muted">{count}</span>
        </h2>
        {hint ? <p className="text-small text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

const listClass = "m-0 list-none divide-y divide-line rounded-card border border-line bg-surface p-0";

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-card border border-dashed border-line px-4 py-6 text-center text-small text-muted">{children}</p>;
}

function RemoveButton({ email, busy, onRemove }: { email: string; busy: boolean; onRemove: (email: string) => void }) {
  return (
    <button
      type="button"
      className={`${btnGhostDanger} ${btnSmall}`}
      disabled={busy}
      aria-label={`Quitar acceso a ${email}`}
      onClick={() => onRemove(email)}
    >
      Quitar
    </button>
  );
}

export function AccessAdminView(props: AccessAdminViewProps) {
  const { viewer, owners, emails, draft, draftRole, query, busy, error } = props;
  const isOwner = viewer === "owner";
  const needle = query.trim().toLowerCase();
  const matches = (e: AllowedEmailView) => !needle || e.email.includes(needle);
  const admins = emails.filter((e) => e.role === "admin");
  const members = emails.filter((e) => e.role === "member");
  const shownAdmins = admins.filter(matches);
  const shownMembers = members.filter(matches);
  const followed = (admin: string) => members.filter((m) => m.mentorEmail === admin).length;

  return (
    <div className="mx-auto max-w-[920px] pt-6">
      <h1 className="text-2xl font-extrabold">Accesos</h1>
      <p className="mb-5 mt-1 max-w-[65ch] text-muted">
        {isOwner
          ? "Quién puede entrar a la app y quién acompaña a cada usuario. Los admins suman a sus propios usuarios y ven solo sus métricas."
          : "Los usuarios que sumes quedan a tu cargo: solo vos y la owner los ven en el panel."}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onAdd();
        }}
        className="rounded-card border border-line bg-surface p-4"
      >
        <label htmlFor="access-email" className="mb-2 block text-small font-semibold">
          Dar acceso a un email
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="access-email"
            type="email"
            name="email"
            autoComplete="off"
            required
            placeholder="persona@ejemplo.com"
            value={draft}
            onChange={(e) => props.onDraftChange(e.target.value)}
            className={`${input} min-w-0 flex-[1_1_16rem]`}
          />
          {isOwner ? <RoleSwitch value={draftRole} onChange={props.onDraftRoleChange} /> : null}
          <button type="submit" className={btnPrimary} disabled={busy}>
            Dar acceso
          </button>
        </div>
        <p className="mt-2 text-caption text-muted">
          {isOwner && draftRole === "admin"
            ? "Un admin puede sumar usuarios y ver las métricas de los suyos. No puede crear otros admins."
            : isOwner
              ? "Queda a tu cargo. Después podés asignarlo a un admin."
              : "Va a poder entrar con este email y vas a ver su avance en Métricas."}
        </p>
        {error ? (
          <div role="alert" className="mt-3">
            <Notice tone="warn">{ERROR_COPY[error]}</Notice>
          </div>
        ) : null}
      </form>

      {emails.length > SEARCH_FROM ? (
        <div className="mt-8">
          <label htmlFor="access-search" className="sr-only">
            Buscar por email
          </label>
          <input
            id="access-search"
            type="search"
            placeholder="Buscar por email"
            value={query}
            onChange={(e) => props.onQueryChange(e.target.value)}
            className={`${input} w-full sm:max-w-[320px]`}
          />
        </div>
      ) : null}

      {isOwner ? (
        <Group id="access-admins" title="Admins" count={admins.length} hint="Cada uno ve y suma solo a sus usuarios.">
          {admins.length === 0 ? (
            <Empty>Todavía no hay admins. Elegí Admin al dar acceso para sumar uno.</Empty>
          ) : shownAdmins.length === 0 ? (
            <Empty>Ningún admin coincide con la búsqueda.</Empty>
          ) : (
            <ul className={listClass}>
              {shownAdmins.map((entry) => (
                <PersonRow
                  key={entry.email}
                  email={entry.email}
                  meta={`${plural(followed(entry.email), "usuario a cargo", "usuarios a cargo")} · ${sinceLabel(entry)}`}
                >
                  <Link
                    href={metricsHref("todos", entry.email)}
                    className={`${btnGhost} ${btnSmall}`}
                    aria-label={`Ver métricas de los usuarios de ${entry.email}`}
                  >
                    Ver métricas
                  </Link>
                  <button
                    type="button"
                    className={`${btnGhost} ${btnSmall}`}
                    disabled={busy}
                    aria-label={`Quitar rol de admin a ${entry.email}`}
                    onClick={() => props.onRoleChange(entry.email, "member")}
                  >
                    Quitar admin
                  </button>
                  <RemoveButton email={entry.email} busy={busy} onRemove={props.onRemove} />
                </PersonRow>
              ))}
            </ul>
          )}
        </Group>
      ) : null}

      <Group
        id="access-members"
        title={isOwner ? "Usuarios" : "Mis usuarios"}
        count={members.length}
        hint={isOwner && admins.length ? "Elegí quién acompaña a cada uno." : undefined}
      >
        {members.length === 0 ? (
          <Empty>Todavía no hay usuarios. Sumá el primero con el formulario de arriba.</Empty>
        ) : shownMembers.length === 0 ? (
          <Empty>Ningún usuario coincide con la búsqueda.</Empty>
        ) : (
          <ul className={listClass}>
            {shownMembers.map((entry) => (
              <PersonRow
                key={entry.email}
                email={entry.email}
                meta={`${sinceLabel(entry)}${entry.addedBy && isOwner ? ` · lo sumó ${entry.addedBy}` : ""}`}
              >
                {isOwner ? (
                  <>
                    {admins.length ? (
                      <Select
                        aria-label={`Quién acompaña a ${entry.email}`}
                        value={entry.mentorEmail ?? OWNER_POOL}
                        disabled={busy}
                        wrapperClassName="w-[290px] max-w-full"
                        onChange={(e) => props.onMentorChange(entry.email, e.target.value || null)}
                      >
                        <option value={OWNER_POOL}>A cargo: vos</option>
                        {admins.map((a) => (
                          <option key={a.email} value={a.email}>
                            A cargo: {a.email}
                          </option>
                        ))}
                      </Select>
                    ) : null}
                    <button
                      type="button"
                      className={`${btnGhost} ${btnSmall}`}
                      disabled={busy}
                      aria-label={`Hacer admin a ${entry.email}`}
                      onClick={() => props.onRoleChange(entry.email, "admin")}
                    >
                      Hacer admin
                    </button>
                  </>
                ) : null}
                <RemoveButton email={entry.email} busy={busy} onRemove={props.onRemove} />
              </PersonRow>
            ))}
          </ul>
        )}
      </Group>

      {isOwner ? (
        <p className="mt-8 border-t border-line pt-4 text-small text-muted">
          {owners.length === 1 ? "Owner" : "Owners"}: <span className="break-all text-ink">{owners.join(", ")}</span>. Siempre
          tienen acceso y ven todo; se definen en la configuración del servidor.
        </p>
      ) : null}
    </div>
  );
}
