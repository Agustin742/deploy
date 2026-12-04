import { fireEvent } from "@testing-library/react";

/** Test helper: opens a custom Select and picks the option with the given value. */
export function pickOption(combobox: HTMLElement, value: string) {
  fireEvent.click(combobox);
  const option = document.querySelector<HTMLElement>(`[role="option"][data-value="${CSS.escape(value)}"]`);
  if (!option) throw new Error(`No option with value "${value}"`);
  fireEvent.click(option);
}

/** Visible label of a custom Select's current value. */
export const selectedLabel = (combobox: HTMLElement) => combobox.textContent ?? "";
