"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/shared/ui/primitives";
import type { PersonView } from "../domain/member-profile";
import { loadPerson } from "../infrastructure/community-actions";
import { BoardContainer } from "./board/board-container";
import { CommunityContainer } from "./community-container";
import { PersonPage } from "./person-page";

type Place = "corcho" | "personas";
const PLACES: [Place, string][] = [["corcho", "Corcho"], ["personas", "Personas"]];

/** Comunidad: the board and the people, one at a time. From a note, its author's profile and back to the board. */
export function CommunityHome() {
  const [place, setPlace] = useState<Place>("corcho");
  const [editing, setEditing] = useState(false);
  const [person, setPerson] = useState<PersonView | null>(null);
  const [missing, setMissing] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const scroll = useRef(0);

  useEffect(() => {
    if (person) {
      window.scrollTo(0, 0);
      title.current?.focus({ preventScroll: true });
    } else if (scroll.current) window.scrollTo(0, scroll.current);
  }, [person]);

  const open = async (id: number) => {
    setMissing(false);
    const result = await loadPerson(id).catch(() => null);
    if (!result?.ok || !result.person) return setMissing(true);
    scroll.current = window.scrollY;
    setPerson(result.person);
  };
  const edit = () => {
    setPerson(null);
    setEditing(true);
    setPlace("personas");
  };

  const tabs = (
    <nav aria-label="Comunidad" className="flex gap-7">
      {PLACES.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-current={place === id ? "page" : undefined}
          onClick={() => {
            scroll.current = 0;
            setEditing(false);
            setMissing(false);
            setPlace(id);
          }}
          className={`min-h-11 cursor-pointer border-b-[3px] pb-1 font-display text-title font-extrabold ${place === id ? "border-accent" : "border-transparent text-muted hover:border-line-strong hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );

  if (place === "personas") return <CommunityContainer heading={tabs} startEditing={editing} />;
  return (
    <>
      {person ? (
        <div className="pt-4">
          <button
            type="button"
            onClick={() => setPerson(null)}
            className="mb-5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
            Corcho
          </button>
          <PersonPage person={person} titleRef={title} onEdit={edit} />
        </div>
      ) : null}
      {/* The board stays as it was left while a profile is open. */}
      <div hidden={Boolean(person)}>
        {missing ? (
          <div role="alert" className="mt-3.5">
            <Notice tone="warn">No pudimos abrir ese perfil. Puede que ya no se muestre.</Notice>
          </div>
        ) : null}
        <BoardContainer heading={tabs} onPerson={(id) => void open(id)} onEditProfile={edit} />
      </div>
    </>
  );
}
