"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { requestHelp } from "@/features/follow-up/infrastructure/help-actions";
import { computeMatch, hasCv } from "@/features/matching/domain/engine";
import { buildPrompt } from "@/features/matching/domain/prompt";
import { NEVER } from "@/features/reminders/domain/answers";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { addDays } from "@/shared/lib/dates";
import { debounce } from "@/shared/lib/debounce";
import { uid } from "@/shared/lib/ids";
import { withViewTransition } from "@/shared/lib/view-transition";
import { sources } from "../domain/applications";
import { addInterview, applyAppEdit, recalcOne, refreshMatchFromJd, removeApp, removeInterview } from "../domain/edit";
import { nextStep } from "../domain/next-step";
import { applicationsUi, useApplicationsUi, type DetailPanel } from "../store/applications-ui";
import { ApplicationDetailView } from "./application-detail-view";

const JD_RECALC_MS = 350;
const MIN_JD_LENGTH = 40;
const ASK_AGAIN_DAYS = 7;

export type Notify = (message: string, action?: { label: string; run: () => void }) => void;

export interface ApplicationDetailProps {
  id: string;
  today: string;
  onNavigate: (tab: string) => void;
  onNotify: Notify;
}

/** Full screen of one application: reads the store, writes every edit back. */
export function ApplicationDetail({ id, today, onNavigate, onNotify }: ApplicationDetailProps) {
  const panel = useApplicationsUi((s) => s.panel);
  const confirmDel = useApplicationsUi((s) => s.confirmDel);
  const aiAskId = useApplicationsUi((s) => s.aiAskId);
  const app = useAppStore((s) => s.state.apps.find((a) => a.id === id));
  const profile = useAppStore((s) => s.state.profile);
  const platforms = useAppStore((s) => s.state.platforms);
  const iaModule = useAppStore((s) => s.state.mods.ia);
  const [fallback, setFallback] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const shown = useRef<DetailPanel | null>(null);

  const ui = applicationsUi.getState();
  const update = appStore.getState().update;

  const recalcSoon = useMemo(
    () => debounce(() => update((s) => refreshMatchFromJd(s, id, today), { immediate: true }), JD_RECALC_MS),
    [update, id, today],
  );

  // The screen starts at its top, and the list comes back where the person left it.
  useLayoutEffect(() => {
    const listScroll = window.scrollY;
    if (listScroll) window.scrollTo(0, 0);
    return () => {
      if (listScroll) requestAnimationFrame(() => window.scrollTo(0, listScroll));
    };
  }, []);

  // Opening a card moves the focus into it, closing it gives the focus back; the page scrolls only if the target is out of view.
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = panel;
    if (!panel && !before) return;
    const target = panel
      ? root.current?.querySelector<HTMLElement>("[data-panel-title]")
      : root.current?.querySelector<HTMLElement>(`[data-card="${before!.id}"] button`);
    target?.focus({ preventScroll: true });
    const box = target?.closest<HTMLElement>("[data-panel],[data-card]");
    if (!panel) {
      box?.scrollIntoView?.({ block: "nearest", behavior: "instant" });
      return;
    }
    // A panel may be taller than the window: what must be in view is its title, below the sticky header.
    const top = box?.getBoundingClientRect().top ?? 0;
    if (top < 64 || top > window.innerHeight * 0.6) box?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [panel]);

  const show = (next: DetailPanel | null) => void withViewTransition(() => applicationsUi.getState().setPanel(next));
  const closePanel = () => {
    const now = applicationsUi.getState().panel;
    show(now?.from ? { id: now.from } : null);
  };

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const now = applicationsUi.getState().panel;
      void withViewTransition(() => applicationsUi.getState().setPanel(now?.from ? { id: now.from } : null));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panel]);

  if (!app) return null;

  const edit = (path: string, value: string | boolean, immediate = false) => {
    update((s) => applyAppEdit(s, id, path, value, today), { immediate });
    if (path === "jd") recalcSoon();
  };

  const setStatus = (estado: string) => {
    if (estado === app.estado) return;
    const { estado: was, estadoDesde = "", recordarDesde = "" } = app;
    edit("estado", estado, true);
    onNotify(`Pasó a "${estado}"`, {
      label: "Deshacer",
      // The status goes first: setting it stamps the other two, which then get their old values back.
      run: () =>
        update(
          (s) =>
            [["estado", was], ["estadoDesde", estadoDesde], ["recordarDesde", recordarDesde]].reduce(
              (acc, [path, value]) => applyAppEdit(acc, id, path, value, today),
              s,
            ),
          { immediate: true },
        ),
    });
  };

  const newInterview = (fecha: string) => {
    const interviewId = uid();
    update(
      (s) => {
        const added = applyAppEdit(addInterview(s, id, today, () => interviewId), id, `ent:${interviewId}:fecha`, fecha, today);
        return app.estado === "En revisión" ? applyAppEdit(added, id, "estado", "Entrevista", today) : added;
      },
      { immediate: true },
    );
    return interviewId;
  };

  const askHelp = async () => {
    const result = await requestHelp("test", app.empresa, app.puesto, "").catch(() => ({ ok: false }) as const);
    onNotify(result.ok ? "Listo, le avisamos a tu acompañante." : "No pudimos avisarle a tu acompañante. Probá de nuevo en un rato.");
  };

  const copy = async (text: string, okMessage: string) => {
    if (await copyToClipboard(text)) {
      setFallback(null);
      onNotify(okMessage);
    } else {
      setFallback(text);
      onNotify("No se pudo copiar solo. El texto quedó seleccionado para que lo copies.");
    }
  };

  return (
    <ApplicationDetailView
      ref={root}
      app={app}
      today={today}
      step={nextStep(app, today)}
      match={app.match ?? computeMatch(app.jd ?? "", profile, today)}
      sources={sources(platforms)}
      panel={panel}
      confirmDel={confirmDel}
      onBack={ui.close}
      onField={edit}
      onStatus={setStatus}
      onOpen={show}
      onClosePanel={closePanel}
      onGoCv={() => onNavigate("cv")}
      onJd={(jd) => {
        update((s) => refreshMatchFromJd(applyAppEdit(s, id, "jd", jd, today), id, today), { immediate: true });
        // Without a result there is something to fix (no CV, or too little text): the Match card explains it.
        if ("err" in computeMatch(jd, profile, today)) show({ id: "match" });
      }}
      onPrep={(key, txt, immediate) =>
        update(
          (s) => applyAppEdit(applyAppEdit(s, id, `pre:${key}:txt`, txt, today), id, `pre:${key}:ok`, Boolean(txt.trim()), today),
          { immediate },
        )
      }
      onInterviewDate={(fecha) => {
        newInterview(fecha);
        onNotify("Entrevista guardada");
      }}
      onNewInterview={() => show({ id: "entrevistas", interviewId: newInterview(today), from: panel?.id })}
      onRemoveInterview={(interviewId) => {
        show({ id: "entrevistas" });
        update((s) => removeInterview(s, id, interviewId), { immediate: true });
      }}
      onLater={() => {
        edit("recordarDesde", addDays(today, ASK_AGAIN_DAYS), true);
        onNotify(`Dale. Te volvemos a preguntar en ${ASK_AGAIN_DAYS} días.`);
      }}
      onDecided={(accepted) => {
        edit("recordarDesde", NEVER, true);
        onNotify(accepted ? "¡Felicitaciones por tu nuevo trabajo!" : "Anotado. Seguís con las demás.");
      }}
      onHelp={() => void askHelp()}
      onLearned={(text) => {
        edit("comentarios", [app.comentarios.trim(), text].filter(Boolean).join("\n"), true);
        onNotify("Guardado en tus notas");
      }}
      onDelAsk={() => ui.setConfirmDel(true)}
      onDelNo={() => ui.setConfirmDel(false)}
      onDelYes={() => {
        ui.close();
        update((s) => removeApp(s, id), { immediate: true });
        onNotify("Postulación eliminada");
      }}
      report={{
        iaModule,
        shareName: profile.shareName,
        asking: aiAskId === id,
        fallbackText: fallback,
        onRecalc: () => {
          update((s) => recalcOne(s, id, today), { immediate: true });
          onNotify("Match actualizado");
        },
        onCopyPrompt: () => {
          if ((app.jd ?? "").trim().length < MIN_JD_LENGTH) return onNotify("Pegá primero la descripción del puesto");
          if (!hasCv(profile)) return onNotify("Cargá tu CV en la pestaña Mi CV");
          ui.setAiAsk(id);
        },
        onAiGo: () => {
          ui.setAiAsk(null);
          void copy(buildPrompt(app, profile), "Prompt copiado. Pegalo solo en la IA que elijas.");
        },
        onAiNo: () => ui.setAiAsk(null),
        onCopyReport: () => void copy(app.report, "Informe copiado"),
      }}
    />
  );
}
