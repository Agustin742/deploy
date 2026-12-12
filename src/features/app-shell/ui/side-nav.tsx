import type { NavGroupId, TabId } from "../domain/tabs";
import { TabBadge, type HeaderTab } from "./app-header";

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

const item =
  "relative flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-3 text-left text-body transition-colors";

/** Wide layouts: every section at once, in labelled groups, beside the content. */
export function SideNav({ groups, active, onSelect }: SideNavProps) {
  return (
    <nav aria-label="Secciones" className="sticky top-20 max-h-[calc(100vh-6rem)] w-52 shrink-0 self-start overflow-y-auto pb-6 pt-6">
      {groups ? (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <div key={g.id} role="group" aria-labelledby={`nav-group-${g.id}`}>
              <p id={`nav-group-${g.id}`} className="app-label mb-1 px-3">
                {g.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {g.tabs.map((t) => {
                  const on = t.id === active;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-current={on ? "page" : undefined}
                        onClick={() => onSelect(t.id)}
                        className={`${item} ${
                          on
                            ? "bg-soft font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
                            : "font-medium text-muted hover:bg-soft hover:text-ink"
                        }`}
                      >
                        {t.label}
                        <TabBadge count={t.badge} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2 px-3" aria-hidden="true">
          {[64, 120, 96, 112, 80].map((w) => (
            <span key={w} className="h-6 animate-pulse rounded-control bg-soft motion-reduce:animate-none" style={{ width: w }} />
          ))}
        </div>
      )}
    </nav>
  );
}
