"use client";

import { useState } from "react";
import { appStore, useAppStore } from "@/features/state/store/use-app-store";
import { todayIso } from "@/shared/lib/dates";
import { applyAppEdit } from "../domain/edit";
import { countByStatus, visibleApps } from "../domain/list";
import { applicationsUi, useApplicationsUi } from "../store/applications-ui";
import { ApplicationDetail, type Notify } from "./application-detail";
import { ApplicationsView } from "./applications-view";

export interface ApplicationsTabProps {
  onNavigate: (tab: string) => void;
  onNotify: Notify;
}

export function ApplicationsTab({ onNavigate, onNotify }: ApplicationsTabProps) {
  const apps = useAppStore((s) => s.state.apps);
  const filter = useApplicationsUi((s) => s.filter);
  const q = useApplicationsUi((s) => s.q);
  const sort = useApplicationsUi((s) => s.sort);
  const [today] = useState(todayIso);
  const openId = useApplicationsUi((s) => s.openId);
  const ui = applicationsUi.getState();

  if (openId && apps.some((a) => a.id === openId)) {
    return <ApplicationDetail key={openId} id={openId} today={today} onNavigate={onNavigate} onNotify={onNotify} />;
  }

  return (
    <ApplicationsView
        apps={visibleApps(apps, { filter, q, sort })}
        total={apps.length}
        counts={countByStatus(apps)}
        filter={filter}
        q={q}
        sort={sort}
        onFilter={ui.setFilter}
        onQuery={ui.setQ}
        onSort={ui.setSort}
        onOpen={ui.open}
        onStatus={(id, estado) =>
          appStore.getState().update((s) => applyAppEdit(s, id, "estado", estado), { immediate: true })
        }
        onNew={() => onNavigate("nueva")}
      />
  );
}
