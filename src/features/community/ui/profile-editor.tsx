"use client";

import { useId, useRef, useState, type Ref } from "react";
import { shrinkImage } from "@/shared/lib/shrink-image";
import { Notice } from "@/shared/ui/primitives";
import { btn, btnGhostDanger, btnPrimary } from "@/shared/ui/styles";
import { checkProfile, MAX_LENGTH, PROFILE_FIELDS, type MyProfileView, type ProfileField, type ProfileFields, type ProfileIssue } from "../domain/member-profile";
import type { SaveProfileInput } from "../infrastructure/community-actions";
import { profileGrid } from "./person-page";

/** Big enough for the profile page on a sharp screen. */
const PHOTO_SIDE = 900;

const issueText = (field: ProfileField, issue: ProfileIssue) => {
  if (issue === "long") return `Hasta ${MAX_LENGTH[field]} caracteres`;
  if (issue === "missing") return field === "name" ? "Falta tu nombre" : "Falta a qué te dedicás";
  return field === "linkedin" ? "Pegá el link de tu perfil de LinkedIn" : "Ese link no funciona. Copialo entero";
};

const line =
  "block w-full rounded-none border-0 border-b border-line-strong bg-transparent py-1.5 placeholder:text-muted placeholder:opacity-100 hover:border-ink focus:border-accent focus:shadow-[0_1px_0_var(--accent)] focus:outline-none! aria-invalid:border-bad";

const ROWS: { key: ProfileField; label: string; placeholder: string; tall?: boolean }[] = [
  { key: "help", label: "Doy una mano con", placeholder: "Lo que le explicarías a un amigo", tall: true },
  { key: "seeks", label: "Busco", placeholder: "Mi primer trabajo como QA", tall: true },
  { key: "about", label: "Sobre mí", placeholder: "Lo que quieras, en dos líneas", tall: true },
  { key: "linkedin", label: "LinkedIn", placeholder: "Para que puedan escribirte" },
  { key: "portfolio", label: "Portfolio", placeholder: "Si tenés" },
];

const fieldsFrom = (source: Partial<ProfileFields>) =>
  Object.fromEntries(PROFILE_FIELDS.map((key) => [key, source[key] ?? ""])) as unknown as ProfileFields;

export interface ProfileEditorProps {
  /** The saved profile, or null the first time. */
  mine: MyProfileView | null;
  /** Texts to start from when there is no profile yet (from the CV). */
  draft: Pick<ProfileFields, "name" | "what">;
  titleRef: Ref<HTMLHeadingElement>;
  busy: boolean;
  error: string | null;
  onPublish: (input: SaveProfileInput) => void;
  onHide: () => void;
}

/** The profile page with its texts open to write on, so what you see is what the others get. */
export function ProfileEditor({ mine, draft, titleRef, busy, error, onPublish, onHide }: ProfileEditorProps) {
  const [fields, setFields] = useState<ProfileFields>(() => fieldsFrom(mine ?? draft));
  const [photo, setPhoto] = useState<string | null>(mine?.photo ?? null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const { issues } = checkProfile(fields);

  const write = (key: ProfileField, className: string, { label, placeholder, tall }: { label?: string; placeholder: string; tall?: boolean }) => {
    const issue = tried ? issues[key] : undefined;
    const props = {
      id: `${id}-${key}`,
      name: key,
      value: fields[key],
      placeholder,
      maxLength: MAX_LENGTH[key],
      "aria-label": label,
      "aria-invalid": issue ? true : undefined,
      "aria-describedby": issue ? `${id}-${key}-issue` : undefined,
      onChange: (e: { target: { value: string } }) => setFields((f) => ({ ...f, [key]: e.target.value })),
    };
    return (
      <div className="min-w-0">
        {tall ? (
          <textarea rows={1} {...props} className={`${line} ${className} resize-none field-sizing-content`} />
        ) : (
          <input type="text" {...props} className={`${line} ${className}`} />
        )}
        {issue ? (
          <p id={`${id}-${key}-issue`} className="mt-1 text-small text-bad">
            {issueText(key, issue)}
          </p>
        ) : null}
      </div>
    );
  };

  const pick = async (chosen: File | undefined) => {
    if (!chosen) return;
    setPhotoFailed(false);
    try {
      setPhoto(await shrinkImage(chosen, PHOTO_SIDE));
    } catch {
      setPhotoFailed(true);
    }
    // The same file can be chosen again after removing it.
    if (file.current) file.current.value = "";
  };

  const submit = () => {
    setTried(true);
    const first = PROFILE_FIELDS.find((key) => issues[key]);
    if (first) return form.current?.querySelector<HTMLElement>(`[name=${first}]`)?.focus();
    onPublish({ ...fields, ...(photo === (mine?.photo ?? null) ? {} : { photo }) });
  };

  return (
    <form
      ref={form}
      noValidate
      className={profileGrid}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="min-w-0">
        <h2 ref={titleRef} tabIndex={-1} className="sr-only">
          Mi perfil
        </h2>
        {write("name", "font-display text-[clamp(2.125rem,4.4vw,3.375rem)] font-extrabold leading-[1.1] tracking-[-0.035em]", { label: "Nombre", placeholder: "Tu nombre" })}
        <div className="mt-3.5 grid gap-x-7 gap-y-2 sm:grid-cols-2">
          {write("what", "text-section", { label: "A qué te dedicás", placeholder: "A qué te dedicás" })}
          {write("city", "text-section", { label: "Tu ciudad", placeholder: "Tu ciudad" })}
        </div>
        <div className="mt-7 grid gap-4">
          {ROWS.map(({ key, label, placeholder, tall }) => (
            <div key={key} className="grid gap-x-6 sm:grid-cols-[150px_minmax(0,1fr)]">
              <label htmlFor={`${id}-${key}`} className="font-semibold sm:pt-2">
                {label}
              </label>
              {write(key, "text-lg", { placeholder, tall })}
            </div>
          ))}
        </div>
        <p className="mt-7 max-w-[62ch]">
          Lo ven solo las personas con cuenta. Lo que dejes vacío no aparece. Tu CV, tu correo y tus postulaciones no se muestran nunca.
        </p>
        <div aria-live="polite" className="mt-4 empty:hidden">
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button type="submit" disabled={busy} className={`${btnPrimary} max-sm:w-full`}>
            {mine?.published ? "Guardar cambios" : "Publicar mi perfil"}
          </button>
          {mine?.published ? (
            <button type="button" disabled={busy} className={`${btnGhostDanger} max-sm:w-full`} onClick={onHide}>
              Dejar de mostrarlo
            </button>
          ) : null}
        </div>
      </div>
      <div className="w-full max-w-[420px] max-lg:order-first">
        <input ref={file} type="file" accept="image/*" hidden aria-label="Tu foto" onChange={(e) => void pick(e.target.files?.[0])} />
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview or our own photo route */}
            <img src={photo} alt="Tu foto" className="block max-h-[340px] w-full rounded-[4px] object-cover object-[50%_25%] lg:max-h-[540px]" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => file.current?.click()}>
                Cambiar foto
              </button>
              <button type="button" className={btnGhostDanger} onClick={() => setPhoto(null)}>
                Quitar
              </button>
            </div>
          </>
        ) : (
          <div className="grid content-center justify-items-center gap-3 rounded-[4px] border border-dashed border-line-strong p-5 text-center lg:aspect-[4/5]">
            <button type="button" className={btn} onClick={() => file.current?.click()}>
              Subir una foto
            </button>
            <p className="text-muted">Si preferís no subirla, va tu nombre solo.</p>
          </div>
        )}
        <p aria-live="polite" className="mt-2 text-small text-bad empty:hidden">
          {photoFailed ? "No pudimos abrir esa foto. Probá con un JPG o un PNG." : ""}
        </p>
      </div>
    </form>
  );
}
