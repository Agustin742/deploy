"use client";

import { useEffect, useRef, useState } from "react";
import { recordReminderAnswer } from "@/features/activity/infrastructure/actions";
import { applyAppEdit } from "@/features/applications/domain/edit";
import type { HelpTopic } from "@/features/follow-up/domain/help";
import { requestHelp } from "@/features/follow-up/infrastructure/help-actions";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { todayIso } from "@/shared/lib/dates";
import { answerReminder, answersFor } from "../domain/answers";
import { computeReminders, VISIBLE_REMINDERS, type Reminder } from "../domain/rules";
import { RemindersView, type HandledReminder } from "./reminders-view";

/** A plain confirmation folds away on its own after this long. */
const DONE_FADE_MS = 2600;

function doneText(r: Reminder, answerId: string): string {
  const answer = answersFor(r.kind).find((a) => a.id === answerId);
  const who = r.empresa.trim() || r.puesto.trim() || "La postulación";
  if (answer?.estado) return `Listo, ${who} pasó a ${answer.estado}.`;
  if (answer?.snoozeDays) return `Listo, te volvemos a preguntar en ${answer.snoozeDays} días.`;
  if (answer?.feedback) return "¡Bien! Lo anotamos en la entrevista.";
  return "Listo, no te preguntamos más por esta.";
}

export function RemindersContainer() {
  const apps = useAppStore((s) => s.state.apps);
  const [today] = useState(todayIso);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [handled, setHandled] = useState<HandledReminder[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pendingTimers = timers.current;
    return () => pendingTimers.forEach(clearTimeout);
  }, []);

  const dismiss = (key: string) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    setHandled((list) => list.filter((h) => h.key !== key));
  };

  const all = computeReminders(apps, today);
  const pending = expanded ? all : all.slice(0, VISIBLE_REMINDERS);

  /** Tells the mentor; if that fails, the row says so instead of promising they know. */
  const askForHelp = (key: string, topic: HelpTopic, reminder: Reminder, note: string) => {
    const failed = () => setHandled((list) => list.map((h) => (h.key === key ? { ...h, helpFailed: true } : h)));
    void requestHelp(topic, reminder.empresa, reminder.puesto, note)
      .then((result) => {
        if (!result.ok) failed();
      })
      .catch(failed);
  };

  const answer = (reminder: Reminder, answerId: string) => {
    // A second tap before the list re-renders would answer twice; the first one wins.
    const live = computeReminders(appStore.getState().state.apps, today);
    if (!live.some((r) => r.appId === reminder.appId && r.kind === reminder.kind)) return;
    const result = answerReminder(appStore.getState().state, reminder, answerId, today);
    appStore.getState().update(() => result.state, { immediate: true });
    void recordReminderAnswer().catch(() => undefined);
    const key = `${reminder.appId}:${reminder.kind}:${Date.now()}`;
    setHandled((list) => [...list, { key, reminder, done: doneText(reminder, answerId), giveBack: result.giveBack ?? null }]);
    if (!result.giveBack) timers.current.set(key, setTimeout(() => dismiss(key), DONE_FADE_MS));
    if (result.giveBack?.kind === "help") askForHelp(key, result.giveBack.topic, reminder, "");
  };

  /** Saves the note in the interview; with `askHelp` it also goes to the mentor, and the row says so in place. */
  const saveNote = (item: HandledReminder, note: string, askHelp: boolean) => {
    if (item.giveBack?.kind === "note" && note) {
      const { appId, interviewId } = item.giveBack;
      appStore.getState().update((s) => applyAppEdit(s, appId, `ent:${interviewId}:feedback`, note, today));
    }
    if (!askHelp) return dismiss(item.key);
    setHandled((list) => list.map((h) => (h.key === item.key ? { ...h, giveBack: { kind: "help", topic: "interview" } } : h)));
    askForHelp(item.key, "interview", item.reminder, note);
  };

  return (
    <RemindersView
      open={open}
      onToggleOpen={() => setOpen((o) => !o)}
      next={all[0] ?? null}
      pending={pending}
      hiddenCount={all.length - pending.length}
      expanded={expanded}
      handled={handled}
      onAnswer={answer}
      onToggleAll={() => setExpanded((e) => !e)}
      onCopy={copyToClipboard}
      onSaveNote={saveNote}
      onDismiss={dismiss}
    />
  );
}
