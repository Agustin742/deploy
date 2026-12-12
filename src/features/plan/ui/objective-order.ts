/**
 * The order of the objective cards when one is open. The open card spans the whole row, so it moves to the
 * start of the row it was in: it opens where the person tapped instead of dropping below.
 */
export function openFirstInRow<T extends string>(ids: T[], openId: string | null, columns: number): T[] {
  const index = openId === null ? -1 : ids.indexOf(openId as T);
  if (index < 0 || columns < 2) return ids;
  const rowStart = index - (index % columns);
  if (rowStart === index) return ids;
  const rest = ids.filter((id) => id !== openId);
  return [...rest.slice(0, rowStart), ids[index], ...rest.slice(rowStart)];
}
