/**
 * Y scale of a count chart: the top of the axis and its gridline values, all whole numbers
 * (counts never come in halves). The top is the largest count, rounded up to even so the middle line is whole.
 */
export function chartScale(max: number): { top: number; ticks: number[] } {
  if (max <= 1) return { top: 1, ticks: [0, 1] };
  const top = max % 2 === 0 ? max : max + 1;
  return { top, ticks: [0, top / 2, top] };
}
