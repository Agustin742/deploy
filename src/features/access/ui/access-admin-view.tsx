import { Chip, EmptyState, Notice } from "@/shared/ui/primitives";
import { Select } from "@/shared/ui/select";
import { btn, btnDanger, btnPrimary, btnSmall, fieldLabel, input, item, panel, row, smallMuted } from "@/shared/ui/styles";
import type { AdminError, AllowedEmailView } from "../domain/allowed-email-view";
import type { ListedRole, StaffRole } from "../domain/role";

export interface AccessAdminViewProps {
  /** Who is looking: owners manage everyone, admins only their own members. */
  viewer: StaffRole;
  owners: string[];
  emails: AllowedEmailView[];
  draft: string;
  draftRole: ListedRole;
  busy: boolean;
  error: AdminError | null;
  onDraftChange: (value: string) => void;
  onDraftRoleChange: (role: ListedRole) => void;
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
  failed: "No pudimos completar la acción. Intentá de nuevo.",
};

/** Select value for the owner's own pool (a real email can never be empty). */
const OWNER_POOL = "";

const since = (entry: AllowedEmailView) =>
  `Desde ${entry.createdAt.slice(0, 10)}${entry.addedBy ? ` · agregado por ${entry.addedBy}` : ""}`;

export function AccessAdminView(props: AccessAdminViewProps) {
  const { viewer, owners, emails, draft, draftRole, busy, error, onDraftChange, onDraftRoleChange, onAdd } = props;
  const isOwner = viewer === "owner";
  const admins = emails.filter((e) => e.role === "admin");
  const members = emails.filter((e) => e.role === "member");

  return (
    <div className="mx-auto max-w-[720px] pt-6">
      <h1 className="text-2xl font-extrabold">Accesos</h1>
      <p className="mb-4 mt-1 text-muted">
        {isOwner
          ? "Solo los emails de esta lista (y los owners) pueden ingresar a la app. Los admins suman y acompañan a sus propios usuarios."
          : "Los usuarios que sumes quedan a tu cargo: solo vos y la owner los ven en el panel."}
      </p>

      <section className={`${panel} mb-4`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAdd();
          }}
          className="flex flex-col gap-3"
        >
          <label className={fieldLabel}>
            Dar acceso a un email
            <input
              type="email"
              name="email"
              autoComplete="off"
              required
              placeholder="persona@ejemplo.com"
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              className={input}
            />
          </label>
          {isOwner ? (
            <label className={fieldLabel}>
              Rol
              <Select value={draftRole} onChange={(e) => onDraftRoleChange(e.target.value === "admin" ? "admin" : "member")}>
                <option value="member">Usuario</option>
                <option value="admin">Admin (puede sumar usuarios y ver sus métricas)</option>
              </Select>
            </label>
          ) : null}
          {error ? (
            <div role="alert">
              <Notice tone="warn">{ERROR_COPY[error]}</Notice>
            </div>
          ) : null}
          <div>
            <button type="submit" className={btnPrimary} disabled={busy}>
              Dar acceso
            </button>
          </div>
        </form>
      </section>

      {isOwner ? <AdminList {...props} admins={admins} members={members} /> : null}

      <section aria-label={isOwner ? "Usuarios" : "Mis usuarios"} className="mt-6">
        <h2 className="mb-2 text-lg font-extrabold">
          {isOwner ? "Usuarios" : "Mis usuarios"} ({members.length})
        </h2>
        {members.length === 0 ? (
          <EmptyState title="Todavía no hay usuarios">Agregá el primero con el formulario de arriba.</EmptyState>
        ) : (
          <ul className="m-0 list-none p-0">
            {members.map((entry) => (
              <li key={entry.email} className={`${item} ${row} justify-between`}>
                <div className="min-w-0">
                  <b className="break-all">{entry.email}</b>
                  <div className={smallMuted}>{since(entry)}</div>
                </div>
                <div className={row}>
                  {isOwner ? (
                    <>
                      <Select
                        aria-label={`Quién acompaña a ${entry.email}`}
                        value={entry.mentorEmail ?? OWNER_POOL}
                        disabled={busy}
                        onChange={(e) => props.onMentorChange(entry.email, e.target.value || null)}
                      >
                        <option value={OWNER_POOL}>A cargo: owner</option>
                        {admins.map((a) => (
                          <option key={a.email} value={a.email}>
                            A cargo: {a.email}
                          </option>
                        ))}
                      </Select>
                      <button
                        type="button"
                        className={`${btn} ${btnSmall}`}
                        disabled={busy}
                        onClick={() => props.onRoleChange(entry.email, "admin")}
                      >
                        Hacer admin
                      </button>
                    </>
                  ) : null}
                  <RemoveButton email={entry.email} busy={busy} onRemove={props.onRemove} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isOwner ? (
        <section className="mt-6" aria-label="Owners">
          <h2 className="mb-1 text-lg font-extrabold">Owners</h2>
          <p className={smallMuted}>Siempre tienen acceso y ven todo. Se definen en la configuración del servidor.</p>
          <ul className="mt-2 list-none p-0 text-sm">
            {owners.map((owner) => (
              <li key={owner} className="break-all">
                {owner}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function AdminList({
  admins,
  members,
  busy,
  onRemove,
  onRoleChange,
}: AccessAdminViewProps & { admins: AllowedEmailView[]; members: AllowedEmailView[] }) {
  return (
    <section aria-label="Admins" className="mt-6">
      <h2 className="mb-2 text-lg font-extrabold">Admins ({admins.length})</h2>
      {admins.length === 0 ? (
        <p className={smallMuted}>Todavía no hay admins. Elegí el rol Admin al dar acceso para sumar uno.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {admins.map((entry) => {
            const count = members.filter((m) => m.mentorEmail === entry.email).length;
            return (
              <li key={entry.email} className={`${item} ${row} justify-between`}>
                <div className="min-w-0">
                  <div className={row}>
                    <b className="break-all">{entry.email}</b>
                    <Chip tone="info">Admin</Chip>
                  </div>
                  <div className={smallMuted}>
                    {count === 1 ? "1 usuario a cargo" : `${count} usuarios a cargo`} · {since(entry)}
                  </div>
                </div>
                <div className={row}>
                  <button
                    type="button"
                    className={`${btn} ${btnSmall}`}
                    disabled={busy}
                    aria-label={`Quitar rol de admin a ${entry.email}`}
                    onClick={() => onRoleChange(entry.email, "member")}
                  >
                    Quitar admin
                  </button>
                  <RemoveButton email={entry.email} busy={busy} onRemove={onRemove} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RemoveButton({ email, busy, onRemove }: { email: string; busy: boolean; onRemove: (email: string) => void }) {
  return (
    <button
      type="button"
      className={`${btnDanger} ${btnSmall}`}
      disabled={busy}
      aria-label={`Quitar acceso a ${email}`}
      onClick={() => onRemove(email)}
    >
      Quitar
    </button>
  );
}
