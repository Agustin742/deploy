"use client";

import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

export interface DailySearchUiState {
  /** Month shown (YYYY-MM); null means the current month. In memory, like the original. */
  month: string | null;
  /** Selected day of the month shown; null means today (or day 1 away from the current month). */
  day: number | null;
  /** Platform being edited in place. */
  editId: string | null;
  /** Platform waiting for removal confirmation. */
  deleteId: string | null;
  setMonth: (month: string) => void;
  selectDay: (day: number | null) => void;
  edit: (id: string) => void;
  askDelete: (id: string) => void;
  /** Cancels any edit or removal in progress. */
  clearRow: () => void;
}

export const dailySearchUi = createStore<DailySearchUiState>()((set) => ({
  month: null,
  day: null,
  editId: null,
  deleteId: null,
  setMonth: (month) => set({ month }),
  selectDay: (day) => set({ day }),
  edit: (id) => set({ editId: id, deleteId: null }),
  askDelete: (id) => set({ deleteId: id, editId: null }),
  clearRow: () => set({ editId: null, deleteId: null }),
}));

export function useDailySearchUi<T>(selector: (s: DailySearchUiState) => T): T {
  return useStore(dailySearchUi, selector);
}
