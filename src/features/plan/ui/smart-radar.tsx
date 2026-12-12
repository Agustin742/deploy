"use client";

import { useState } from "react";
import type { AreaProgress } from "../domain/radar";

const SIZE = 340;
const CENTER = SIZE / 2;
const RADIUS = 105;
const RINGS = [25, 50, 75, 100];
const MAX_LABEL = 22;

const point = (i: number, n: number, pct: number) => {
  const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
  const r = (RADIUS * pct) / 100;
  return { x: CENTER + r * Math.cos(angle), y: CENTER + r * Math.sin(angle) };
};
const polygon = (values: number[]) => values.map((pct, i) => point(i, values.length, pct)).map((p) => `${p.x},${p.y}`).join(" ");
const shortName = (name: string) => (name.length > MAX_LABEL ? `${name.slice(0, MAX_LABEL - 1)}…` : name);
const detail = (a: AreaProgress) => `${a.done} de ${a.total} ${a.total === 1 ? "hecho" : "hechos"} (${a.pct}%)`;

/**
 * The SMART radar ("rombo"): one axis per area with objectives in the period, reaching out as more of them
 * are done. A single series in the accent; the list below carries the same numbers as text.
 */
const MEMBER_TEXT = {
  empty: "Elegí un área en tus objetivos para ver tu avance por área.",
  few: "El rombo aparece cuando tus objetivos estén en 3 áreas o más.",
};

export function SmartRadar({ areas, text = MEMBER_TEXT }: { areas: AreaProgress[]; text?: { empty: string; few: string } }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!areas.length) {
    return <p className="text-small text-muted">{text.empty}</p>;
  }
  const n = areas.length;
  const active = hover === null ? null : areas[hover];
  const activePoint = hover === null ? null : point(hover, n, areas[hover].pct);

  return (
    <div className="grid items-center gap-4 md:grid-cols-[minmax(0,22rem)_1fr]">
      {n >= 3 ? (
        <div className="relative mx-auto w-full max-w-[22rem]">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={`Rombo de avance por área: ${areas.map((a) => `${a.name} ${a.pct}%`).join(", ")}`}
            className="block h-auto w-full overflow-visible"
          >
            {RINGS.map((pct) => (
              <polygon key={pct} points={polygon(areas.map(() => pct))} fill="none" stroke="var(--line)" strokeWidth={1} />
            ))}
            {areas.map((a, i) => {
              const end = point(i, n, 100);
              const label = point(i, n, 118);
              const anchor = Math.abs(label.x - CENTER) < 4 ? "middle" : label.x > CENTER ? "start" : "end";
              return (
                <g key={a.name}>
                  <line x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} stroke="var(--line)" strokeWidth={1} />
                  <text x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle" fontSize={11} fill="var(--muted)">
                    {shortName(a.name)}
                  </text>
                </g>
              );
            })}
            <polygon
              points={polygon(areas.map((a) => a.pct))}
              fill="var(--accent)"
              fillOpacity={0.14}
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {areas.map((a, i) => {
              const p = point(i, n, a.pct);
              return (
                <g
                  key={a.name}
                  data-testid={`radar-point-${i}`}
                  tabIndex={0}
                  aria-label={`${a.name}: ${detail(a)}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="cursor-default outline-none"
                >
                  <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
                  <circle cx={p.x} cy={p.y} r={hover === i ? 6 : 4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                </g>
              );
            })}
          </svg>
          {active && activePoint ? (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-control border border-line bg-surface px-2.5 py-1.5 text-small shadow-card"
              style={{ left: `${(activePoint.x / SIZE) * 100}%`, top: `${(activePoint.y / SIZE) * 100}%` }}
            >
              <span className="block font-semibold text-ink">{active.name}</span>
              <span className="block text-muted">{detail(active)}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-small text-muted">{text.few}</p>
      )}
      <ul aria-label="Avance por área" className="m-0 list-none divide-y divide-line p-0 text-small">
        {areas.map((a) => (
          <li key={a.name} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="min-w-0">{a.name}</span>
            <span className="shrink-0 tabular-nums text-muted">{detail(a)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
