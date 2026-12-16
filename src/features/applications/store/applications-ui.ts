"use client";

import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { SortKey } from "../domain/list";

/** The cards of the detail screen that open to edit. */
export type PanelId = "match" | "contacto" | "notas" | "preparacion" | "entrevistas" | "oferta";

export interface DetailPanel {
  id: PanelId;
  /** One interview instead of the list. */
  interviewId?: string;
  /** The panel "Listo" goes back to; without it, the overview. */
  from?: PanelId;
}

export interface ApplicationsUiState {
  filter: string;
  q: string;
  sort: SortKey;
  /** Application shown in the detail screen. */
  openId: string | null;
  /** Open card of that screen, or null for the overview. */
  panel: DetailPanel | null;
  confirmDel: boolean;
  /** The "before sharing with an AI" notice is showing for this application. */
  aiAskId: string | null;
  setFilter: (filter: string) => void;
  setQ: (q: string) => void;
  setSort: (sort: SortKey) => void;
  open: (id: string) => void;
  close: () => void;
  setPanel: (panel: DetailPanel | null) => void;
  setConfirmDel: (value: boolean) => void;
  setAiAsk: (id: string | null) => void;
}

/** Transient view state of the Postulaciones tab (in memory, like the original). */
export const applicationsUi = createStore<ApplicationsUiState>()((set) => ({
  filter: "Todos",
  q: "",
  sort: "fecha",
  openId: null,
  panel: null,
  confirmDel: false,
  aiAskId: null,
  setFilter: (filter) => set({ filter }),
  setQ: (q) => set({ q }),
  setSort: (sort) => set({ sort }),
  open: (id) => set({ openId: id, panel: null, confirmDel: false, aiAskId: null }),
  close: () => set({ openId: null, panel: null, confirmDel: false, aiAskId: null }),
  setPanel: (panel) => set({ panel, confirmDel: false, aiAskId: null }),
  setConfirmDel: (confirmDel) => set({ confirmDel }),
  setAiAsk: (aiAskId) => set({ aiAskId }),
}));

export function useApplicationsUi<T>(selector: (s: ApplicationsUiState) => T): T {
  return useStore(applicationsUi, selector);
}
