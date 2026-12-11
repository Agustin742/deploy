"use client";

import { useEffect, useRef, useState } from "react";
import { recordCvUpload } from "@/features/activity/infrastructure/actions";
import { recalcAll } from "@/features/applications/domain/edit";
import { hasCv } from "@/features/matching/domain/engine";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { todayIso } from "@/shared/lib/dates";
import { downloadFile, downloadText } from "@/shared/lib/download";
import { backupFile } from "../domain/backup";
import { cvPdfFile } from "../domain/cv-pdf";
import { recognizedSkills } from "../domain/cv-skills";
import { parseBackupText, setCvText, setProfileField } from "../domain/profile-edit";
import { isPdf, readCvFile, READING_PDF_MESSAGE } from "../domain/read-cv-file";
import { extractPdfText } from "../infrastructure/extract-pdf-text";
import { renderCvPdf } from "../infrastructure/render-cv-pdf";
import { CvView } from "./cv-view";

const SAVED_FLASH_MS = 1500;

export function CvTab({ onNotify }: { onNotify: (message: string) => void }) {
  const profile = useAppStore((s) => s.state.profile);
  const [today] = useState(todayIso);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(savedTimer.current), []);

  const flashSaved = () => {
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), SAVED_FLASH_MS);
  };

  return (
    <CvView
      profile={profile}
      hasCv={hasCv(profile)}
      skills={recognizedSkills(profile)}
      saved={saved}
      onField={(key, value, immediate) => {
        appStore.getState().update((s) => setProfileField(s, key, value), { immediate });
        flashSaved();
      }}
      onCvFile={async (file) => {
        if (isPdf(file)) onNotify(READING_PDF_MESSAGE);
        const result = await readCvFile(file, extractPdfText);
        if (result.status === "ok") {
          appStore.getState().update((s) => setCvText(s, result.text), { immediate: true });
          // Only counts the upload for the owner's metrics; a failure must not bother the user.
          void recordCvUpload().catch(() => undefined);
        }
        onNotify(result.message);
      }}
      onRecalcAll={() => {
        const { state, count } = recalcAll(appStore.getState().state, today);
        appStore.getState().update(() => state, { immediate: true });
        onNotify(`${count} postulaciones recalculadas`);
      }}
      onRestoreFile={async (file) => {
        const restored = appStore.getState().importBackup(parseBackupText(await file.text()));
        onNotify(restored ? "Copia restaurada" : "El archivo no es una copia válida");
      }}
      onDownloadPdf={async () => {
        const { filename, blocks } = cvPdfFile(appStore.getState().state.profile, todayIso());
        try {
          const ok = downloadFile(filename, await renderCvPdf(blocks), "application/pdf");
          onNotify(ok ? "CV en PDF listo" : "No se pudo descargar el PDF");
        } catch {
          onNotify("No se pudo descargar el PDF");
        }
      }}
      onDownloadBackup={async () => {
        const { filename, data } = backupFile(appStore.getState().state, todayIso());
        if (downloadText(filename, data, "application/json")) {
          onNotify("Copia lista");
          return;
        }
        // Same fallback as the legacy artifact when downloads are not available.
        onNotify((await copyToClipboard(data)) ? "Copia copiada al portapapeles" : "No se pudo descargar");
      }}
    />
  );
}
