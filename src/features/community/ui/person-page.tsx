import type { ReactNode, Ref } from "react";
import { btn, btnPrimary } from "@/shared/ui/styles";
import type { PersonView } from "../domain/member-profile";
import { PastNotes } from "./past-notes";
import { hasPicture, Photo } from "./photo";

const row = "grid gap-1 border-b border-line py-5 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-6";
export const profileGrid = "grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:gap-16";

function OutLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`${className} max-sm:w-full`}>
      {children}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

/** One person, as they chose to tell it. Without a photo, the name takes the room. */
export function PersonPage({ person, titleRef, onEdit }: { person: PersonView; titleRef: Ref<HTMLHeadingElement>; onEdit: () => void }) {
  const picture = hasPicture(person);
  const told = [
    ["Da una mano con", person.help],
    ["Busca", person.seeks],
    ["Sobre mí", person.about],
  ].filter(([, text]) => text);
  return (
    <article className={picture ? profileGrid : "max-w-[760px]"}>
      <div className="min-w-0">
        <h2
          ref={titleRef}
          tabIndex={-1}
          className={`break-words font-extrabold tracking-[-0.035em] outline-none! ${picture ? "text-[clamp(2.375rem,5vw,4rem)] leading-none" : "text-[clamp(2.75rem,8vw,6rem)] leading-[0.94]"}`}
        >
          {person.name}
        </h2>
        <p className="mt-4 break-words text-section">{[person.what, person.city].filter(Boolean).join(", ")}</p>
        <dl className="m-0 mt-9 border-t border-ink empty:hidden">
          {told.map(([label, text]) => (
            <div key={label} className={row}>
              <dt className="font-semibold sm:pt-0.5">{label}</dt>
              <dd className="m-0 max-w-[52ch] whitespace-pre-line break-words text-lg">{text}</dd>
            </div>
          ))}
          <PastNotes personId={person.id} className={row} />
        </dl>
        <div className="mt-7 flex flex-wrap gap-2.5">
          {person.mine ? (
            <button type="button" className={`${btnPrimary} max-sm:w-full`} onClick={onEdit}>
              Editar mi perfil
            </button>
          ) : null}
          {person.linkedin ? (
            <OutLink href={person.linkedin} className={person.mine ? btn : btnPrimary}>
              {person.mine ? "Mi LinkedIn" : "Escribirle por LinkedIn"}
            </OutLink>
          ) : null}
          {person.portfolio ? (
            <OutLink href={person.portfolio} className={btn}>
              {person.mine ? "Mi portfolio" : "Ver su portfolio"}
            </OutLink>
          ) : null}
        </div>
      </div>
      {picture ? (
        <div className="max-w-[420px] max-lg:order-first">
          <Photo person={person} large />
        </div>
      ) : null}
    </article>
  );
}
