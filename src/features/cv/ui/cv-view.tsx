import type { ChangeEvent } from "react";
import { ENG_TXT } from "@/features/matching/domain/engine";
import type { Profile } from "@/features/state/domain/types";
import { Chip, EmptyState, PageHead, Select } from "@/shared/ui/primitives";
import { btn, btnPrimary, fieldLabel, input, panel, row } from "@/shared/ui/styles";
import type { RecognizedSkills } from "../domain/cv-skills";

export interface CvViewProps {
  profile: Profile;
  hasCv: boolean;
  skills: RecognizedSkills;
  /** Briefly true after an edit, to show "Guardado". */
  saved: boolean;
  /** `immediate` is true for selects and checkboxes, which save right away. */
  onField: <K extends keyof Profile>(key: K, value: Profile[K], immediate: boolean) => void;
  onCvFile: (file: File) => void;
  onRecalcAll: () => void;
  onRestoreFile: (file: File) => void;
  onDownloadPdf: () => void;
  onDownloadBackup: () => void;
}

/** File picker styled as a button; the input stays focusable for keyboard users. */
function FileButton({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => void }) {
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onFile(file);
  };
  return (
    <label className={`${btn} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent`}>
      {label}
      <input type="file" accept={accept} className="sr-only" onChange={pick} />
    </label>
  );
}

export function CvView({
  profile: p,
  hasCv,
  skills,
  saved,
  onField,
  onCvFile,
  onRecalcAll,
  onRestoreFile,
  onDownloadPdf,
  onDownloadBackup,
}: CvViewProps) {
  return (
    <>
      <PageHead title="Mi CV">
        El match se calcula contra este texto. Se guarda solo mientras escribís.{" "}
        <span aria-live="polite" className="font-mono text-xs font-medium text-ok">
          {saved ? "Guardado" : ""}
        </span>
      </PageHead>
      {hasCv ? null : (
        <div className="mb-4">
          <EmptyState title="Cargá tu CV para activar el match">Subí tu CV en PDF o pegá el texto completo.</EmptyState>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className={panel} aria-labelledby="cv-text-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 id="cv-text-title" className="text-base font-bold">
              Tu CV
            </h3>
            <FileButton label="Subir CV (PDF, .txt o .md)" accept=".pdf,application/pdf,.txt,.md,text/plain,text/markdown" onFile={onCvFile} />
          </div>
          <label className={fieldLabel}>
            Texto del CV
            <textarea
              className={`${input} resize-y leading-normal`}
              rows={22}
              value={p.cv}
              placeholder="Pegá tu CV: experiencia, educación, proyectos, herramientas, idiomas…"
              onChange={(e) => onField("cv", e.target.value, false)}
            />
          </label>
          <div className={`${row} mt-3`}>
            <button type="button" className={btnPrimary} onClick={onRecalcAll}>
              Recalcular todas las postulaciones
            </button>
          </div>
          <p className="mt-3 text-xs text-muted">
            El PDF se lee en tu navegador y solo se guarda el texto: el archivo no se sube a ningún servidor. Funciona con PDF con texto seleccionable (no con
            imágenes escaneadas). Si tu CV está en Word, copiá el texto y pegalo acá. Cuando generás un informe con IA se te avisa qué datos se comparten; los
            emails y teléfonos del CV se omiten.
          </p>
        </section>

        <div className="grid content-start gap-4">
          <section className={panel} aria-labelledby="cv-profile-title">
            <h3 id="cv-profile-title" className="mb-3 text-base font-bold">
              Tu perfil
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={fieldLabel}>
                Nombre (se toma del CV)
                <input className={input} value={p.name} placeholder="Aparece solo al pegar tu CV" onChange={(e) => onField("name", e.target.value, false)} />
              </label>
              <label className={fieldLabel}>
                Titular
                <input className={input} value={p.headline} placeholder="Ej. Frontend Developer · React" onChange={(e) => onField("headline", e.target.value, false)} />
              </label>
              <label className={fieldLabel}>
                Años de experiencia
                <input
                  className={input}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={40}
                  value={p.years}
                  placeholder="Ej. 3"
                  onChange={(e) => onField("years", e.target.value, false)}
                />
              </label>
              <label className={fieldLabel}>
                Inglés
                <Select value={String(p.english)} onChange={(e) => onField("english", e.target.value, true)}>
                  <option value="">Detectar del CV</option>
                  {[1, 2, 3].map((i) => (
                    <option key={i} value={String(i)}>
                      {ENG_TXT[i]}
                    </option>
                  ))}
                </Select>
              </label>
              <label className={`${fieldLabel} sm:col-span-2`}>
                Skills adicionales (separadas por coma)
                <input
                  className={input}
                  value={p.extraSkills}
                  placeholder="Ej. Astro, Three.js, Accesibilidad"
                  onChange={(e) => onField("extraSkills", e.target.value, false)}
                />
              </label>
            </div>
            <label className="mt-4 flex cursor-pointer items-start gap-2 text-small text-ink">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={p.shareName}
                onChange={(e) => onField("shareName", e.target.checked, true)}
              />
              Incluir mi nombre cuando comparto datos con una IA (por defecto no)
            </label>
          </section>

          <section className={panel} aria-labelledby="cv-skills-title">
            <h3 id="cv-skills-title" className="mb-2 text-base font-bold">
              Skills que el sistema reconoce en tu CV
            </h3>
            {skills.found.length || skills.extra.length ? (
              <div className="flex flex-wrap gap-1.5">
                {skills.found.map((s) => (
                  <Chip key={s.n} tone={s.k === "h" ? "info" : "neutral"}>
                    {s.n}
                  </Chip>
                ))}
                {skills.extra.map((s, i) => (
                  <Chip key={`${s}-${i}`} tone="info">
                    {s}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="text-small text-muted">Cuando pegues tu CV, acá aparecen las skills que se usan para el cálculo.</p>
            )}
          </section>

          <section className={panel} aria-labelledby="cv-pdf-title">
            <h3 id="cv-pdf-title" className="mb-1.5 text-base font-bold">
              Tu CV en PDF
            </h3>
            <button type="button" className={btnPrimary} onClick={onDownloadPdf} disabled={!hasCv}>
              Descargar mi CV en PDF
            </button>
            <p className="mt-2 text-xs text-muted">
              {hasCv
                ? "Arma un PDF con tu nombre, titular y el texto de tu CV, en una columna y texto real, para adjuntar al postularte: los sistemas de selección (ATS) lo leen bien."
                : "Cargá tu CV para poder descargarlo en PDF. Va en una columna y texto real, para adjuntar al postularte: los sistemas de selección (ATS) lo leen bien."}
            </p>
          </section>

          <section className={panel} aria-labelledby="cv-backup-title">
            <h3 id="cv-backup-title" className="mb-1.5 text-base font-bold">
              Copia de seguridad
            </h3>
            <p className="mb-3 text-xs text-muted">
              Tus datos ya se guardan en tu cuenta. La copia sirve para tener un respaldo propio: incluye todo lo que cargaste (CV, postulaciones, registro de
              la red y objetivos), así que guardala en un lugar privado.
            </p>
            <div className="grid gap-3">
              <div>
                <button type="button" className={btn} onClick={onDownloadBackup}>
                  Descargar copia de seguridad (JSON)
                </button>
                <p className="mt-1 text-xs text-muted">Te guarda todo lo que cargaste en un archivo para recuperarlo después.</p>
              </div>
              <div>
                <FileButton label="Restaurar desde una copia (JSON)" accept=".json,application/json" onFile={onRestoreFile} />
                <p className="mt-1 text-xs text-muted">Reemplaza tus datos actuales por los de un archivo de copia que descargaste antes.</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
