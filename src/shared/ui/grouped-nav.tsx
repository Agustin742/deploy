"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { TabBadge } from "./tab-badge";

export interface GroupedNavItem {
  id: string;
  label: string;
  /** Things waiting there; shown as a small count. */
  badge?: number;
  /** A page to go to; without it the item calls `onSelect`. */
  href?: string;
}

export interface GroupedNavGroup {
  id: string;
  label: string;
  items: GroupedNavItem[];
}

export interface GroupedNavProps {
  /** Name of the navigation landmark. */
  label: string;
  groups: GroupedNavGroup[];
  /** The item of the current page. */
  activeId: string;
  onSelect?: (id: string) => void;
  className?: string;
}

const row =
  "relative flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-3 text-left text-body transition-colors";
const idle = "font-medium text-muted hover:bg-soft hover:text-ink";
const current =
  "bg-soft font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent";

const groupOf = (groups: GroupedNavGroup[], id: string) => groups.find((g) => g.items.some((i) => i.id === id))?.id ?? null;
const total = (g: GroupedNavGroup) => g.items.reduce((sum, i) => sum + (i.badge ?? 0), 0);

/**
 * Navigation in collapsible groups: one group open at a time (on wide screens, the current page's to start),
 * and a closed group shows the sum of its counts. A group with a single item is that item, named like the group.
 */
export function GroupedNav({ label, groups, activeId, onSelect, className = "" }: GroupedNavProps) {
  const baseId = useId();
  // Wide screens start with the current group open; narrow ones start closed, so the content stays in view.
  const wide = useMediaQuery("(min-width: 1024px)");
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  // A new current page goes back to the default (state adjusted during render, not in an effect).
  const [seenActive, setSeenActive] = useState(activeId);
  if (seenActive !== activeId) {
    setSeenActive(activeId);
    setChosen(undefined);
  }
  const open = chosen === undefined ? (wide ? groupOf(groups, activeId) : null) : chosen;
  const setOpen = setChosen;

  const item = (it: GroupedNavItem, text: string, badge?: number) => {
    const on = it.id === activeId;
    const body = (
      <>
        {text}
        <TabBadge count={badge} />
      </>
    );
    const cls = `${row} ${on ? current : idle}`;
    return it.href ? (
      <Link href={it.href} aria-current={on ? "page" : undefined} className={cls}>
        {body}
      </Link>
    ) : (
      <button type="button" aria-current={on ? "page" : undefined} onClick={() => onSelect?.(it.id)} className={cls}>
        {body}
      </button>
    );
  };

  return (
    <nav aria-label={label} className={className}>
      <ul className="flex flex-col gap-1">
        {groups.map((g) => {
          if (g.items.length === 1) return <li key={g.id}>{item(g.items[0], g.label, g.items[0].badge)}</li>;
          const expanded = open === g.id;
          const panelId = `${baseId}-${g.id}`;
          const holdsActive = g.items.some((i) => i.id === activeId);
          return (
            <li key={g.id}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : g.id)}
                className={`${row} ${holdsActive ? "font-semibold text-ink hover:bg-soft" : idle}`}
              >
                <span className="flex items-center gap-2">
                  {g.label}
                  {expanded ? null : <TabBadge count={total(g)} />}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 8 5 5 5-5" />
                </svg>
              </button>
              {expanded ? (
                <ul id={panelId} role="group" aria-label={g.label} className="mt-0.5 flex flex-col gap-0.5 border-l border-line pl-2 ml-3">
                  {g.items.map((it) => (
                    <li key={it.id}>{item(it, it.label, it.badge)}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
