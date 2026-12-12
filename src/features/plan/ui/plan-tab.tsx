"use client";

import { useEffect, useState } from "react";
import { removeItem, setItemField } from "@/features/registries/domain/items";
import { sortRegistry } from "@/features/registries/domain/registries";
import { addRegistryItem } from "@/features/registries/ui/registry-container";
import type { ModKey } from "@/features/state/domain/types";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { mondayOf, todayIso } from "@/shared/lib/dates";
import { buildBoard } from "../domain/board";
import { withCoachVariables, type CoachArea } from "../domain/coach-variables";
import { areaProgress } from "../domain/radar";
import { VARS } from "../domain/indicators";
import { varOpts, visVars, weekVars } from "../domain/variables";
import { shiftPlanMonth, shiftWeek, toggleWeekVar } from "../domain/week-selection";
import { loadMyCoachAreas } from "../infrastructure/coach-variable-actions";
import { PlanView, type PlanPeriod } from "./plan-view";

const DIRECTION_FIELDS = [
  ["activos", "Mis activos: lo que ya tengo (habilidades, experiencia, red)"],
  ["aspiraciones", "Mis aspiraciones y valores"],
  ["mercado", "Realidades del mercado: lo que se pide y se paga"],
  ["sintesis", "Dónde encajan las tres cosas"],
  ["objetivoLaboral", "Mi objetivo laboral"],
] as const;

const BRAND_FIELDS = [
  ["promesa", "Mi propuesta de valor: qué ofrezco que me distingue"],
  ["audiencia", "A quién me dirijo"],
  ["historia", "Mi historia profesional en pocas líneas"],
  ["titular", "Titular de LinkedIn"],
] as const;

const MAX_VARS_MESSAGE = "Máximo 5 variables por semana. Sacá una para elegir otra.";

export interface PlanTabProps {
  /** Monday of the week being planned, or null for the current one. */
  planWeek: string | null;
  onPlanWeekChange: (week: string) => void;
  onNavigate: (tab: string) => void;
  onNotify: (message: string) => void;
}

export function PlanTab({ planWeek, onPlanWeekChange, onNavigate, onNotify }: PlanTabProps) {
  const state = useAppStore((s) => s.state);
  const [today] = useState(todayIso);
  const [period, setPeriod] = useState<PlanPeriod>("Semanal");
  const coachAreas = useCoachAreas();
  const [planMonth, setPlanMonth] = useState<string | null>(null);
  const currentWeek = mondayOf(today);
  const week = planWeek || currentWeek;
  const month = planMonth || today.slice(0, 7);
  const selected = weekVars(state, week);
  const update = appStore.getState().update;
  const weekly = period === "Semanal";

  // The page shows only the planned week (or month); other periods are one arrow away.
  const objectives = sortRegistry(
    "objetivos",
    state.objetivos.filter((o) =>
      weekly ? o.periodo !== "Mensual" && o.semana === week : o.periodo === "Mensual" && o.mes === month,
    ),
  );

  const areaOptions = withCoachVariables(
    varOpts(state, { periodo: period, semana: week }, today),
    coachAreas.map((a) => a.name),
  );

  return (
    <PlanView
      period={period}
      onPeriod={setPeriod}
      week={week}
      month={month}
      isCurrentWeek={week === currentWeek}
      onShift={(direction) =>
        weekly ? onPlanWeekChange(shiftWeek(week, direction * 7)) : setPlanMonth(shiftPlanMonth(month, direction))
      }
      variables={visVars(state).map((v) => ({ id: v.id, name: v.n, description: v.d }))}
      selected={selected}
      onToggleVariable={(id, checked) => {
        const result = toggleWeekVar(appStore.getState().state, week, id, checked);
        if (!result.ok) {
          onNotify(MAX_VARS_MESSAGE);
          return;
        }
        update(() => result.state, { immediate: true });
      }}
      objectives={objectives}
      areaOptions={areaOptions}
      coachAreas={coachAreas}
      areas={areaProgress(objectives, areaOptions)}
      onAddObjective={() =>
        addRegistryItem(
          "objetivos",
          today,
          weekly ? { periodo: "Semanal", planWeek: week } : { periodo: "Mensual", planMonth: month },
        )
      }
      onObjectiveField={(id, field, value, immediate) =>
        update((s) => setItemField(s, "objetivos", id, field, value, today), { immediate })
      }
      onDeleteObjective={(id) => update((s) => removeItem(s, "objetivos", id), { immediate: true })}
      board={buildBoard(state, selected, today)}
      metas={state.metas}
      onMeta={(key, value) => update((s) => ({ ...s, metas: { ...s.metas, [key]: value } }))}
      onGo={onNavigate}
      modules={VARS.filter((v) => v.mod).map((v) => ({
        mod: v.mod as ModKey,
        name: v.n,
        description: v.d ?? "",
        enabled: state.mods[v.mod as ModKey],
      }))}
      onToggleModule={(mod, enabled) =>
        update((s) => ({ ...s, mods: { ...s.mods, [mod]: enabled } }), { immediate: true })
      }
      direction={
        state.mods.valores
          ? DIRECTION_FIELDS.map(([key, label]) => ({ key, label, value: state.base[key] }))
          : null
      }
      onDirection={(key, value) => update((s) => ({ ...s, base: { ...s.base, [key]: value } }))}
      brand={
        state.mods.marca
          ? BRAND_FIELDS.map(([key, label]) => ({ key, label, value: state.marca[key] }))
          : null
      }
      onBrand={(key, value) => update((s) => ({ ...s, marca: { ...s.marca, [key]: value } }))}
    />
  );
}

/** The areas the member's companion added (P12), with their examples. Loads once; without them the base ones still work. */
function useCoachAreas(): CoachArea[] {
  const [areas, setAreas] = useState<CoachArea[]>([]);
  useEffect(() => {
    let live = true;
    loadMyCoachAreas()
      .then((result) => {
        if (live && result.ok) setAreas(result.areas);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return areas;
}
