"use client";

import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { DEFAULT_TAB, type TabId } from "../domain/tabs";

export const TOAST_MS = 2600;
/** A toast with a button stays long enough to reach it. */
export const TOAST_ACTION_MS = 7000;

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ShellUiState {
  /** Active tab. Not persisted: like the original, a reload starts on Resumen. */
  tab: TabId;
  /** Monday of the week shown in Plan, or null for the current week. */
  planWeek: string | null;
  toast: string | null;
  toastAction: ToastAction | null;
  setTab: (tab: TabId) => void;
  setPlanWeek: (week: string | null) => void;
  showToast: (message: string, action?: ToastAction) => void;
  hideToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** Transient view state of the app shell (what is open, not what the person saved). */
export const shellUi = createStore<ShellUiState>()((set) => ({
  tab: DEFAULT_TAB,
  planWeek: null,
  toast: null,
  toastAction: null,
  setTab: (tab) => set({ tab }),
  setPlanWeek: (planWeek) => set({ planWeek }),
  showToast: (message, action) => {
    clearTimeout(toastTimer);
    set({ toast: message, toastAction: action ?? null });
    toastTimer = setTimeout(() => set({ toast: null, toastAction: null }), action ? TOAST_ACTION_MS : TOAST_MS);
  },
  hideToast: () => {
    clearTimeout(toastTimer);
    set({ toast: null, toastAction: null });
  },
}));

export function useShellUi<T>(selector: (s: ShellUiState) => T): T {
  return useStore(shellUi, selector);
}
