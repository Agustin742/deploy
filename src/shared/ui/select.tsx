"use client";

import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/** Same shape the native `<select>` change event had at the call sites: only `target.value` is read. */
export interface SelectChangeEvent {
  target: { value: string };
  currentTarget: { value: string };
}

export interface SelectProps {
  value: string;
  onChange?: (event: SelectChangeEvent) => void;
  /** `<option value="...">Label</option>` elements, as with a native select. */
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  style?: CSSProperties;
  disabled?: boolean;
  id?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  "aria-label"?: string;
}

interface Option {
  value: string;
  label: string;
}

/** Plain text of an option's children (`{name} ({count})` arrives as an array). */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function readOptions(children: ReactNode): Option[] {
  const out: Option[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string | number; children?: ReactNode }>;
    if (el.type === "option") {
      const label = textOf(el.props.children);
      out.push({ value: el.props.value === undefined ? label : String(el.props.value), label });
    } else {
      out.push(...readOptions(el.props.children));
    }
  });
  return out;
}

const LIST_MAX_PX = 288;
const GAP_PX = 6;

interface Placement {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

function place(trigger: HTMLElement): Placement {
  const r = trigger.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const up = below < Math.min(LIST_MAX_PX, 200) && r.top > below;
  const width = Math.max(r.width, 160);
  const left = Math.min(r.left, window.innerWidth - width - 8);
  return up
    ? { left: Math.max(8, left), width, bottom: window.innerHeight - r.top + GAP_PX }
    : { left: Math.max(8, left), width, top: r.bottom + GAP_PX };
}

/**
 * Select-only combobox (WAI-ARIA APG pattern) styled like the rest of the app, replacing the native
 * `<select>` whose open list keeps the platform look. Focus stays on the trigger; the open option is
 * announced through `aria-activedescendant`. The list renders in a portal so drawers and table rows
 * never clip it.
 */
export function Select({
  value,
  onChange,
  children,
  className = "",
  wrapperClassName = "",
  style,
  disabled = false,
  id,
  onClick,
  "aria-label": ariaLabel,
}: SelectProps) {
  const options = readOptions(children);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (i: number) => `${baseId}-opt-${i}`;

  const show = useCallback(
    (at?: number) => {
      if (disabled || !options.length) return;
      setActive(at ?? Math.max(0, selectedIndex));
      setOpen(true);
    },
    [disabled, options.length, selectedIndex],
  );

  const choose = (index: number) => {
    const option = options[index];
    setOpen(false);
    triggerRef.current?.focus();
    if (option && option.value !== value) onChange?.({ target: { value: option.value }, currentTarget: { value: option.value } });
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const update = () => triggerRef.current && setPlacement(place(triggerRef.current));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on the stable baseId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  /** Type-to-find: letters typed within a short window jump to the first matching option. */
  const typeahead = (key: string) => {
    const now = Date.now();
    typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + key.toLowerCase(), at: now };
    const from = open ? active : Math.max(0, selectedIndex);
    const order = [...options.slice(from + 1), ...options.slice(0, from + 1)];
    const hit = order.find((o) => o.label.toLowerCase().startsWith(typed.current.text));
    return hit ? options.indexOf(hit) : -1;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    const move = (index: number) => {
      event.preventDefault();
      if (open) setActive(index);
      else show(index);
    };
    switch (event.key) {
      case "ArrowDown":
        if (event.altKey) return move(active);
        return open ? move(Math.min(last, active + 1)) : move(Math.max(0, selectedIndex));
      case "ArrowUp":
        if (event.altKey && open) {
          event.preventDefault();
          return choose(active);
        }
        return open ? move(Math.max(0, active - 1)) : move(Math.max(0, selectedIndex));
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "Enter":
      case " ":
        event.preventDefault();
        return open ? choose(active) : show();
      case "Escape":
        if (open) {
          // Close only the list, not the drawer or dialog around it.
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
        return;
      case "Tab":
        if (open) choose(active);
        return;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const hit = typeahead(event.key);
          if (hit >= 0) move(hit);
        }
    }
  };

  const current = options[selectedIndex];

  return (
    <div className={`relative min-w-0 ${wrapperClassName}`.trim()}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={(event) => {
          onClick?.(event);
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
        className={`field-input select-trigger ${className}`.trim()}
        style={style}
      >
        <span className="truncate">{current ? current.label : value}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`select-chevron size-4 shrink-0 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>
      {open && placement
        ? createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={ariaLabel}
              tabIndex={-1}
              className="select-list"
              style={{ left: placement.left, minWidth: placement.width, top: placement.top, bottom: placement.bottom }}
              // The list is portaled, but React events still bubble to the trigger's ancestors (table rows).
              onClick={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.preventDefault()}
            >
              {options.map((o, i) => {
                const selected = i === selectedIndex;
                return (
                  <li
                    key={`${o.value}-${i}`}
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    data-value={o.value}
                    data-active={i === active || undefined}
                    className="select-option"
                    onMouseMove={() => setActive(i)}
                    onClick={() => choose(i)}
                  >
                    <span>{o.label}</span>
                    {selected ? (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        className="size-4 shrink-0 text-accent"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                      </svg>
                    ) : null}
                  </li>
                );
              })}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}
