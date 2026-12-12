import type { NavGroupId, TabId } from "../domain/tabs";
import { GroupedNav } from "@/shared/ui/grouped-nav";
import type { HeaderTab } from "./app-header";

export interface NavGroupView {
  id: NavGroupId;
  label: string;
  short: string;
  tabs: HeaderTab[];
}

export interface SideNavProps {
  /** Null while the saved data is loading: the sections depend on it. */
  groups: NavGroupView[] | null;
  active: TabId;
  onSelect: (tab: TabId) => void;
}

/** Wide layouts: the sections in collapsible groups, beside the content. */
export function SideNav({ groups, active, onSelect }: SideNavProps) {
  const box = "sticky top-20 max-h-[calc(100vh-6rem)] w-52 shrink-0 self-start overflow-y-auto pb-6 pt-6";
  if (!groups) {
    return (
      <div className={`${box} flex flex-col gap-2 px-3`} aria-hidden="true">
        {[64, 120, 96, 112].map((w) => (
          <span key={w} className="h-6 animate-pulse rounded-control bg-soft motion-reduce:animate-none" style={{ width: w }} />
        ))}
      </div>
    );
  }
  return (
    <GroupedNav
      label="Secciones"
      className={box}
      activeId={active}
      onSelect={(id) => onSelect(id as TabId)}
      groups={groups.map((g) => ({ id: g.id, label: g.label, items: g.tabs }))}
    />
  );
}
