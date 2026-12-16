import type { ReactNode } from "react";
import type { PersonView } from "../domain/member-profile";
import { hasPicture, Photo } from "./photo";

const grid = "grid grid-cols-[minmax(0,1fr)_76px] gap-x-[18px] sm:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_88px] sm:gap-x-9";

/** The person's own place, before they show up: only they see it. */
function MyPlace({ name, what, action }: { name: string; what: string; action: ReactNode }) {
  return (
    <li className={`${grid} border-b border-line py-5`}>
      <div className="col-span-full min-w-0 sm:col-span-1">
        <h3 className="break-words text-section font-extrabold">{name || "Tu nombre"}</h3>
        {what ? <p className="mt-1 break-words">{what}</p> : null}
      </div>
      <div className="col-span-full mt-2.5 sm:col-span-2 sm:mt-0">
        <p className="mb-3.5 text-[1.0625rem] text-muted sm:text-section">Este es tu lugar. Por ahora lo ves solo vos.</p>
        {action}
      </div>
    </li>
  );
}

export interface PeopleListProps {
  people: PersonView[];
  /** Shown first while the person is not in the list. */
  place: { name: string; what: string; action: ReactNode } | null;
  onOpen: (person: PersonView) => void;
}

/** The community as a list to read: who, what they help with in their own words, and their photo if they have one. */
export function PeopleList({ people, place, onOpen }: PeopleListProps) {
  return (
    <>
      <div aria-hidden="true" className={`${grid} h-px overflow-hidden border-b border-ink text-small font-semibold sm:h-auto sm:pb-2.5`}>
        <span>Quién</span>
        <span>Con qué da una mano</span>
      </div>
      <ul className="m-0 list-none p-0">
        {place ? <MyPlace {...place} /> : null}
        {people.map((p) => {
          const picture = hasPicture(p);
          return (
            <li key={p.id} className={`group relative ${grid} items-start border-b border-line py-5`}>
              <div className={`min-w-0 ${picture ? "" : "max-sm:col-span-full"}`}>
                <h3 className="break-words text-section font-extrabold">
                  <button
                    type="button"
                    data-person={p.id}
                    onClick={() => onOpen(p)}
                    className="cursor-pointer text-left decoration-2 underline-offset-4 outline-none after:absolute after:inset-0 group-hover:underline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
                  >
                    {p.name}
                  </button>
                </h3>
                <p className="mt-1 break-words">{p.what}</p>
                {p.city ? <p className="break-words text-muted">{p.city}</p> : null}
              </div>
              {p.help ? (
                <p className={`max-w-[58ch] break-words text-[1.0625rem] max-sm:mt-2.5 sm:col-start-2 sm:text-section ${picture ? "max-sm:col-start-1" : "max-sm:col-span-full"}`}>
                  <span className="text-muted sm:sr-only">Da una mano con: </span>
                  {p.help}
                </p>
              ) : null}
              {picture ? (
                <div className="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 sm:col-start-3">
                  <Photo person={p} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
