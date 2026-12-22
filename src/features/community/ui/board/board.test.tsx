// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardView, Face, NoteView } from "../../domain/board";
import * as actions from "../../infrastructure/board-actions";
import { loadPerson } from "../../infrastructure/community-actions";
import { CommunityHome } from "../community-home";

const face = (id: number, name: string, patch: Partial<Face> = {}): Face => ({ id, name, what: "QA", photo: null, host: false, mine: false, linkedin: "", ...patch });
const alma = face(9, "Alma Ferreyra", { mine: true });
const note = (id: number, kind: NoteView["kind"], text: string, patch: Partial<NoteView> = {}): NoteView => ({
  id, kind, text, hint: "", join: false, happensAt: null, endsAt: "2027-01-10T12:00:00Z", author: face(id + 100, "Joaquín Paredes"), mine: false, canRemove: false, answers: [], answered: false, contact: "", ...patch,
});
const board = (patch: Partial<BoardView> = {}): BoardView => ({
  me: { published: true, staff: false, full: false, contact: "", face: alma }, posters: [], notes: [], more: false, offer: null, news: null, ...patch,
});
const open = async (view: BoardView) => {
  vi.mocked(actions.loadBoard).mockResolvedValue({ ok: true, board: view });
  render(<CommunityHome />);
  await waitFor(() => expect(screen.queryByText("Cargando…")).toBeNull());
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  window.scrollTo = vi.fn() as never;
});
afterEach(cleanup);

describe("the board", () => {
  it("asks for a profile before pinning, and shows no way to answer without one", async () => {
    await open(board({ me: { published: false, staff: false, full: false, contact: "", face: null }, notes: [note(1, "logro", "Me llamaron"), note(2, "ayuda", "¿Me ayudan?")] }));
    expect(screen.getByRole("button", { name: "Armar mi perfil para pegar notas" })).toBeTruthy();
    for (const name of ["Pegar una nota", "Festejar", /Darle una mano/]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("tears a strip only with words, and then shows how to write to the author", async () => {
    await open(board({ notes: [note(1, "ayuda", "¿Me ayudan?")] }));
    click("Darle una mano a Joaquín Paredes");
    const held = within(await screen.findByRole("dialog", { name: "Nota de Joaquín Paredes" }));
    const give = held.getByRole("button", { name: "Darle el papelito" }) as HTMLButtonElement;
    expect(give.disabled).toBe(true);
    fireEvent.change(held.getByRole("textbox"), { target: { value: "Te cuento" } });
    const answers = [{ who: alma, text: "Te cuento" }];
    vi.mocked(actions.answerNote).mockResolvedValue({ ok: true, board: board({ notes: [note(1, "ayuda", "¿Me ayudan?", { answered: true, answers, contact: "joa@example.com" })] }) });
    fireEvent.click(give);
    expect((await held.findByRole("link", { name: "Escribirle un mail" })).getAttribute("href")).toBe("mailto:joa@example.com");
    expect(actions.answerNote).toHaveBeenCalledWith(1, "Te cuento", 1);
  });

  it("does not let a help note go up without a valid contact, and keeps the text when it fails", async () => {
    await open(board());
    click("Pegar una nota");
    fireEvent.click(screen.getByLabelText("Pido una mano"));
    fireEvent.change(screen.getByLabelText("¿Con qué necesitás una mano?"), { target: { value: "¿Cómo pregunto el sueldo?" } });
    const pin = screen.getByRole("button", { name: "Pegar en el corcho" }) as HTMLButtonElement;
    expect(pin.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Dónde te pueden escribir/), { target: { value: "alma" } });
    expect(pin.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Dónde te pueden escribir/), { target: { value: "alma@example.com" } });
    expect(pin.disabled).toBe(false);
    vi.mocked(actions.pinNote).mockResolvedValue({ ok: false, error: "full" });
    fireEvent.click(pin);
    expect(await screen.findByText(/Ya tenés 3 notas pegadas/)).toBeTruthy();
    expect((screen.getByLabelText("¿Con qué necesitás una mano?") as HTMLTextAreaElement).value).toBe("¿Cómo pregunto el sueldo?");
  });

  it("goes back to the same paper with the keyboard after putting a note back", async () => {
    await open(board({ notes: [note(1, "logro", "Uno"), note(2, "dato", "Dos", { answers: [{ who: face(3, "Beto Gil"), text: "" }] })] }));
    click("Le sirvió a 1");
    expect(within(await screen.findByRole("dialog")).getByRole("button", { name: "Beto Gil" })).toBeTruthy();
    click("Volver al corcho");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Le sirvió a 1"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("leaves no note in the hand when a profile opens from it, or it would block the whole page", async () => {
    await open(board({ notes: [note(2, "dato", "Dos", { answers: [{ who: face(3, "Beto Gil"), text: "" }] })] }));
    vi.mocked(loadPerson).mockResolvedValue({ ok: false, error: "failed" } as never);
    click("Le sirvió a 1");
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Beto Gil" }));
    expect(await screen.findByText(/No pudimos abrir ese perfil/)).toBeTruthy();
    expect(loadPerson).toHaveBeenCalledWith(3);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("puts the note back when asked while it is still coming up", async () => {
    const landed: (() => void)[] = [];
    const animate = vi.fn(() => ({ finished: new Promise<void>((resolve) => landed.push(resolve)), cancel: () => {} }));
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    Object.assign(Element.prototype, { animate });
    try {
      await open(board({ notes: [note(2, "dato", "Dos", { answers: [{ who: face(3, "Beto Gil"), text: "" }] })] }));
      click("Le sirvió a 1");
      await screen.findByRole("dialog");
      click("Volver al corcho");
      expect(screen.queryByRole("dialog")).toBeTruthy();
      await waitFor(() => {
        landed.splice(0).forEach((land) => land());
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      // The pin goes back in on the next frame.
      await new Promise((resolve) => requestAnimationFrame(resolve));
    } finally {
      vi.unstubAllGlobals();
      delete (Element.prototype as Partial<Element>).animate;
    }
  });

  it("asks before taking a note down", async () => {
    await open(board({ notes: [note(1, "dato", "sqlbolt.com", { mine: true, canRemove: true, author: alma })] }));
    expect(screen.getByRole("link", { name: "sqlbolt.com" }).getAttribute("href")).toBe("https://sqlbolt.com");
    click("Despegar la nota de Alma Ferreyra");
    expect(actions.removeNote).not.toHaveBeenCalled();
    vi.mocked(actions.removeNote).mockResolvedValue({ ok: true, board: board() });
    click("Despegar");
    expect(await screen.findByText("El corcho está vacío")).toBeTruthy();
    expect(actions.removeNote).toHaveBeenCalledWith(1, 1);
  });

  it("lets only the team write posters, and stacks them", async () => {
    await open(board());
    expect(screen.queryByRole("button", { name: "Escribir un cartel" })).toBeNull();
    cleanup();
    const posters = [note(1, "cartel", "Hoy me emocioné"), note(2, "cartel", "Abro la sala", { join: true, author: face(5, "Sofía Luna") })];
    await open(board({ me: { published: true, staff: true, full: false, contact: "", face: alma }, posters }));
    expect(screen.getByRole("button", { name: "Escribir un cartel" })).toBeTruthy();
    expect(screen.queryByText("Abro la sala")).toBeNull();
    click("Ver el cartel de Sofía (1 de 2)");
    expect(screen.getByText("Abro la sala")).toBeTruthy();
    expect(screen.queryByText("Hoy me emocioné")).toBeNull();
  });

  it("opens the author's profile with what they pinned before, and comes back to the board", async () => {
    await open(board({ notes: [note(1, "logro", "Me llamaron")] }));
    vi.mocked(loadPerson).mockResolvedValue({ ok: true, person: { id: 101, name: "Joaquín Paredes", what: "QA", city: "", help: "", seeks: "", about: "", linkedin: "", portfolio: "", photo: null, host: false, mine: false } });
    vi.mocked(actions.loadPastNotes).mockResolvedValueOnce({ ok: true, notes: [{ id: 1, text: "Terminé el curso", pinnedAt: "2026-10-15T12:00:00Z" }] });
    click(/^Joaquín Paredes/);
    expect(await screen.findByRole("heading", { name: "Joaquín Paredes" })).toBeTruthy();
    expect(await screen.findByText("Pasó por el corcho")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Corcho" })[0]!);
    expect(screen.queryByText("Pasó por el corcho")).toBeNull();
    expect(screen.getByText("Me llamaron")).toBeTruthy();
  });

  it("marks what is new as seen up to when it was read, and opens the note", async () => {
    const mine = note(1, "ayuda", "¿Me ayudan?", { mine: true, author: alma, answers: [{ who: face(2, "Beto Gil"), text: "Te cuento" }] });
    const news = { helpers: ["Beto Gil"], helpNoteId: 1, cheers: 2, joined: 0, until: "2026-12-22T12:00:00.000Z" };
    await open(board({ notes: [mine], news }));
    expect(screen.getByText("Beto te da una mano.")).toBeTruthy();
    vi.mocked(actions.markNewsSeen).mockResolvedValue({ ok: true, board: board({ notes: [mine] }) });
    click("Leer el papelito");
    expect(within(await screen.findByRole("dialog")).getByText("Te cuento")).toBeTruthy();
    expect(actions.markNewsSeen).toHaveBeenCalledWith(news.until, 1);
  });

  it("offers an achievement and forgets it when the person says no", async () => {
    await open(board({ offer: { key: "a:Entrevista", text: "Conseguí una entrevista" } }));
    expect(screen.getByText("Conseguiste una entrevista.")).toBeTruthy();
    vi.mocked(actions.skipOffer).mockResolvedValue({ ok: true, board: board() });
    click("Ahora no");
    await waitFor(() => expect(screen.queryByText("Conseguiste una entrevista.")).toBeNull());
    expect(actions.skipOffer).toHaveBeenCalledWith("a:Entrevista", 1);
  });
});
