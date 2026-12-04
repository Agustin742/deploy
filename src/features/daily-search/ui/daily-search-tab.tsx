"use client";

import { useState } from "react";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { todayIso } from "@/shared/lib/dates";
import {
  addPlatform,
  streak,
  markAllToday,
  monthView,
  removePlatform,
  resetPlatforms,
  shiftMonth,
  toggleCheck,
  updatePlatform,
  type PlatformResult,
} from "../domain/daily-search";
import { dailySearchUi, useDailySearchUi } from "../store/daily-search-ui";
import { DailySearchView } from "./daily-search-view";

export interface DailySearchTabProps {
  onNotify: (message: string) => void;
  /** Today (YYYY-MM-DD); defaults to the current date. */
  today?: string;
}

export function DailySearchTab({ onNotify, today: todayProp }: DailySearchTabProps) {
  const state = useAppStore((s) => s.state);
  const monthOverride = useDailySearchUi((s) => s.month);
  const dayOverride = useDailySearchUi((s) => s.day);
  const editId = useDailySearchUi((s) => s.editId);
  const deleteId = useDailySearchUi((s) => s.deleteId);
  const [defaultToday] = useState(todayIso);
  const today = todayProp ?? defaultToday;
  const month = monthOverride ?? today.slice(0, 7);
  const todayDay = Number(today.slice(8));
  const isCurrent = month === today.slice(0, 7);
  const day = dayOverride ?? (isCurrent ? todayDay : 1);
  const ui = dailySearchUi.getState();
  const update = appStore.getState().update;

  /** Applies a platform edit that may be refused with a message. */
  const apply = (result: PlatformResult): boolean => {
    if (result.message) onNotify(result.message);
    if (!result.ok) return false;
    update(() => result.state, { immediate: true });
    ui.clearRow();
    return true;
  };

  return (
    <DailySearchView
      month={month}
      view={monthView(state, month, today)}
      day={day}
      streak={streak(state, today)}
      editId={editId}
      deleteId={deleteId}
      onToggle={(id) => update((s) => toggleCheck(s, month, id, day), { immediate: true })}
      onMarkAll={() => update((s) => markAllToday(s, month, day), { immediate: true })}
      onSelectDay={(d) => ui.selectDay(isCurrent && d === todayDay ? null : d)}
      onBackToToday={() => {
        ui.setMonth(today.slice(0, 7));
        ui.selectDay(null);
      }}
      onShiftMonth={(delta) => {
        const next = shiftMonth(month, delta);
        ui.setMonth(next);
        ui.selectDay(next === today.slice(0, 7) ? null : 1);
      }}
      onEdit={ui.edit}
      onAskDelete={ui.askDelete}
      onCancelRow={ui.clearRow}
      onSave={(id, name, url) => void apply(updatePlatform(appStore.getState().state, id, name, url))}
      onDelete={(id) => {
        update((s) => removePlatform(s, id), { immediate: true });
        ui.clearRow();
        onNotify("Página quitada");
      }}
      onAdd={(name, url) => apply(addPlatform(appStore.getState().state, name, url))}
      onReset={() => {
        const r = resetPlatforms(appStore.getState().state);
        update(() => r.state, { immediate: true });
        onNotify(r.message);
      }}
    />
  );
}
