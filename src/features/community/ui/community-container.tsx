"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAppStore } from "@/features/state/store/use-app-store";
import { Notice } from "@/shared/ui/primitives";
import { btn, btnCta, input } from "@/shared/ui/styles";
import { MAX_LENGTH, type MyProfileView, type PersonView } from "../domain/member-profile";
import { hideMyProfile, loadPeople, publishMyProfile, type CommunityError, type MyProfileResult } from "../infrastructure/community-actions";
import { PeopleList } from "./people-list";
import { PersonPage } from "./person-page";
import { ProfileEditor } from "./profile-editor";

const ERROR_TEXT: Record<CommunityError, string> = {
  unauthorized: "Tu sesión terminó. Volvé a entrar para guardar.",
  invalid: "Hay algún dato para corregir.",
  invalid_photo: "No pudimos guardar esa foto. Probá con otra.",
  failed: "No pudimos guardar. Intentá de nuevo.",
};
const SEARCH_DELAY = 300;

type Screen = { name: "list" } | { name: "person"; person: PersonView } | { name: "edit" };

/** The community: the list, one person's profile, and the editor of your own, one at a time. */
export function CommunityContainer({ heading, startEditing = false }: { /** Takes the place of the title. */ heading?: ReactNode; startEditing?: boolean }) {
  const cvName = useAppStore((s) => s.state.profile.name);
  const cvHeadline = useAppStore((s) => s.state.profile.headline);
  const [screen, setScreen] = useState<Screen>(startEditing ? { name: "edit" } : { name: "list" });
  const [people, setPeople] = useState<PersonView[] | null>(null);
  const [more, setMore] = useState(false);
  const [mine, setMine] = useState<MyProfileView | null>(null);
  const [query, setQuery] = useState("");
  /** The search the list on screen answers to. */
  const [shown, setShown] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const moved = useRef(false);
  const lastOpened = useRef<number | null>(null);

  /** Reads a page. Only the latest request counts, so a slow search never replaces a newer one. */
  const read = async (text: string, offset: number) => {
    const turn = ++request.current;
    const result = await loadPeople(text, offset).catch(() => ({ ok: false }) as const);
    if (turn !== request.current) return;
    setLoadFailed(!result.ok);
    if (!result.ok) return;
    // Someone may publish between two pages and push a person into both.
    setPeople((old) => (offset && old ? [...old, ...result.people.filter((p) => !old.some((o) => o.id === p.id))] : result.people));
    setMore(result.more);
    setMine(result.mine);
    setShown(text);
  };

  useEffect(() => {
    const timer = setTimeout(() => void read(query.trim(), 0), query ? SEARCH_DELAY : 0);
    return () => clearTimeout(timer);
  }, [query]);

  // Each screen takes the place of the other: the focus goes to its title, or back to the person just seen.
  useEffect(() => {
    if (!moved.current) return;
    const row = screen.name === "list" ? list.current?.querySelector<HTMLElement>(`[data-person="${lastOpened.current}"]`) : null;
    if (row) {
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "center" });
      return;
    }
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [screen]);

  const show = (next: Screen) => {
    moved.current = true;
    if (next.name !== "list") lastOpened.current = next.name === "person" ? next.person.id : null;
    setError(null);
    setDone("");
    setScreen(next);
  };

  const run = async (action: Promise<MyProfileResult>, message: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action.catch(() => ({ ok: false, error: "failed" }) as const);
    if (result.ok) {
      setMine(result.mine);
      setQuery("");
      await read("", 0);
      show({ name: "list" });
      setDone(message);
    } else setError(ERROR_TEXT[result.error]);
    setBusy(false);
  };

  const showMore = async () => {
    const before = people?.length ?? 0;
    setBusy(true);
    await read(shown, before);
    setBusy(false);
    // The button moves down with the new people: the focus goes to the first of them.
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>("[data-person]")[before]?.focus());
  };

  if (screen.name !== "list") {
    return (
      <div className="pt-4">
        <button
          type="button"
          onClick={() => show({ name: "list" })}
          className="mb-5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
          Comunidad
        </button>
        {screen.name === "person" ? (
          <PersonPage person={screen.person} titleRef={title} onEdit={() => show({ name: "edit" })} />
        ) : people === null ? (
          // The editor starts from what is already saved, so it never opens before knowing it.
          <p className="text-muted">{loadFailed ? "No pudimos cargar tu perfil. Probá de nuevo en un rato." : "Cargando…"}</p>
        ) : (
          <ProfileEditor
            mine={mine}
            draft={{ name: cvName.slice(0, MAX_LENGTH.name), what: cvHeadline.slice(0, MAX_LENGTH.what) }}
            titleRef={title}
            busy={busy}
            error={error}
            onPublish={(profile) => void run(publishMyProfile(profile), mine?.published ? "Cambios guardados" : "Listo, ya te ven en la comunidad")}
            onHide={() => void run(hideMyProfile(), "Tu perfil ya no se muestra. Lo que escribiste queda guardado.")}
          />
        )}
      </div>
    );
  }

  const edit = () => show({ name: "edit" });
  const place =
    people && !shown && !mine?.published
      ? {
          name: mine?.name || cvName,
          what: mine?.what || cvHeadline,
          action: (
            <button type="button" className={btnCta} onClick={edit}>
              Completar y aparecer
            </button>
          ),
        }
      : null;

  return (
    <div ref={list}>
      <div className="mb-6 mt-3.5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3.5">
        {heading ?? (
          <h2 ref={title} tabIndex={-1} className="view-title text-title font-extrabold outline-none!">
            Comunidad
          </h2>
        )}
        <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
          {mine?.published ? (
            <button type="button" className={btn} onClick={edit}>
              Editar mi perfil
            </button>
          ) : null}
          <input
            type="search"
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar en la comunidad"
            placeholder="¿Con qué necesitás una mano?"
            className={`${input} min-h-11 sm:w-[360px]!`}
          />
        </div>
      </div>
      <div aria-live="polite" className="mb-4 empty:hidden">
        {loadFailed ? (
          <Notice tone="warn">No pudimos cargar la comunidad. Probá de nuevo en un rato.</Notice>
        ) : done ? (
          <Notice tone="info">{done}</Notice>
        ) : null}
      </div>
      {people === null ? (
        loadFailed ? null : <p className="text-muted">Cargando…</p>
      ) : people.length === 0 && shown ? (
        <div className="border-t border-ink py-8">
          <h3 className="break-words text-section font-bold">Nadie escribió &quot;{shown}&quot; todavía</h3>
          <p className="mt-1 text-muted">Probá con otra palabra, o con menos letras.</p>
        </div>
      ) : (
        <PeopleList people={people} place={place} onOpen={(person) => show({ name: "person", person })} />
      )}
      {more ? (
        <div className="mt-6 flex justify-center">
          <button type="button" className={btn} disabled={busy} onClick={() => void showMore()}>
            Ver más
          </button>
        </div>
      ) : null}
    </div>
  );
}
