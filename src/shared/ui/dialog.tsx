"use client";

import { useEffect, useRef, type ReactNode } from "react";

export interface DialogProps {
  open: boolean;
  /** Id of the heading that names the dialog. */
  labelledBy: string;
  /** Escape, a click on the backdrop, or the dialog closing any other way. */
  onClose: () => void;
  children: ReactNode;
}

/**
 * A modal on the native `<dialog>`: the browser traps focus, makes the page behind inert, closes on
 * Escape and returns focus to the opener. Mark the field to start in with `data-autofocus`. `open` drives it; every way of closing reports `onClose`.
 */
export function Dialog({ open, labelledBy, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // jsdom has no showModal; the attribute keeps tests on the same markup.
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      // The browser focuses the first control (often the close button); a field marked data-autofocus starts instead.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // The dialog box fills its own element, so a click that lands on the element itself hit the backdrop.
        if (e.target === e.currentTarget) onClose();
      }}
      className="dialog-panel m-auto w-[min(40rem,calc(100%-2rem))] max-w-none overflow-hidden rounded-hero border border-line bg-surface p-0 text-ink shadow-[var(--shadow)] backdrop:bg-[rgba(0,0,0,0.62)]"
    >
      {open ? children : null}
    </dialog>
  );
}
