// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blank } from "@/features/state/domain/state";
import { appStore } from "@/features/state/store/use-app-store";
import type { MyProfileView, PersonView } from "../domain/member-profile";
import { hideMyProfile, loadPeople, publishMyProfile } from "../infrastructure/community-actions";
import { CommunityContainer } from "./community-container";

vi.mock("@/shared/lib/shrink-image", () => ({ shrinkImage: vi.fn(async () => "data:image/jpeg;base64,/9j/AAAA") }));

const person = (patch: Partial<PersonView> = {}): PersonView => ({
  id: 1, name: "Camila Ortega", what: "Frontend", city: "Rosario", help: "React", seeks: "", about: "", linkedin: "https://linkedin.com/in/c", portfolio: "", photo: null, host: false, mine: false, ...patch,
});
const own = (patch: Partial<MyProfileView> = {}): MyProfileView => ({ ...person({ id: 9, name: "Alma", mine: true }), published: true, ...patch });
const answer = (people: PersonView[], more = false, mine: MyProfileView | null = null) => vi.mocked(loadPeople).mockResolvedValue({ ok: true, people, more, mine });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  const state = blank();
  appStore.setState({ state: { ...state, profile: { ...state.profile, name: "Alma Ferreyra", headline: "Full stack" } } });
});
afterEach(cleanup);

describe("the list", () => {
  it("shows no stand-in for a missing photo, and the frog for the host", async () => {
    answer([person({ id: 2, name: "Francisca", host: true }), person(), person({ id: 3, name: "Mateo", photo: "/api/comunidad/3/foto?v=a" })], false, own());
    const { container } = render(<CommunityContainer />);
    await screen.findByRole("button", { name: "Camila Ortega" });
    expect([...container.querySelectorAll("li")].map((li) => li.querySelectorAll("img").length)).toEqual([1, 0, 1]);
  });

  it("keeps a place for who has not published, and takes it away after", async () => {
    answer([person()]);
    render(<CommunityContainer />);
    expect(await screen.findByText(/Este es tu lugar/)).toBeTruthy();
    cleanup();
    answer([own(), person()], false, own());
    render(<CommunityContainer />);
    expect(await screen.findByRole("button", { name: "Editar mi perfil" })).toBeTruthy();
    expect(screen.queryByText(/Este es tu lugar/)).toBeNull();
  });

  it("searches on the server and says when nobody matches", async () => {
    answer([person()]);
    render(<CommunityContainer />);
    await screen.findByRole("button", { name: "Camila Ortega" });
    answer([]);
    type("Buscar en la comunidad", "cobol");
    expect(await screen.findByText('Nadie escribió "cobol" todavía')).toBeTruthy();
    expect(loadPeople).toHaveBeenLastCalledWith("cobol", 0);
  });

  it("adds the next page without repeating anyone", async () => {
    answer([person()], true);
    render(<CommunityContainer />);
    await screen.findByRole("button", { name: "Ver más" });
    answer([person(), person({ id: 5, name: "Hugo" })]);
    click("Ver más");
    expect(await screen.findByRole("button", { name: "Hugo" })).toBeTruthy();
    expect(loadPeople).toHaveBeenLastCalledWith("", 1);
    expect(screen.getAllByRole("button", { name: "Camila Ortega" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
  });

  it("says so when it cannot load", async () => {
    vi.mocked(loadPeople).mockResolvedValue({ ok: false, error: "failed" });
    render(<CommunityContainer />);
    expect(await screen.findByText(/No pudimos cargar la comunidad/)).toBeTruthy();
  });
});

it("opens a person with only what they filled in, and goes back to their row", async () => {
  answer([person()]);
  render(<CommunityContainer />);
  fireEvent.click(await screen.findByRole("button", { name: "Camila Ortega" }));
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Camila Ortega" }));
  expect(screen.getByText("Da una mano con")).toBeTruthy();
  expect(screen.queryByText("Busca")).toBeNull();
  expect(screen.getByRole("link", { name: /Escribirle por LinkedIn/ }).getAttribute("href")).toBe("https://linkedin.com/in/c");
  expect(screen.queryByRole("link", { name: /portfolio/ })).toBeNull();
  click("Comunidad");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Camila Ortega" }));
});

describe("my profile", () => {
  it("starts from the CV, asks for what is missing, and publishes", async () => {
    answer([]);
    render(<CommunityContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Completar y aparecer" }));
    expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe("Alma Ferreyra");
    expect((screen.getByLabelText("A qué te dedicás") as HTMLInputElement).value).toBe("Full stack");
    type("A qué te dedicás", "");
    type("LinkedIn", "alma");
    click("Publicar mi perfil");
    expect(screen.getByText("Falta a qué te dedicás")).toBeTruthy();
    expect(screen.getByText("Pegá el link de tu perfil de LinkedIn")).toBeTruthy();
    expect(publishMyProfile).not.toHaveBeenCalled();

    type("A qué te dedicás", "Backend");
    type("LinkedIn", "linkedin.com/in/alma");
    fireEvent.change(screen.getByLabelText("Tu foto", { selector: "input" }), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    await screen.findByRole("button", { name: "Cambiar foto" });
    vi.mocked(publishMyProfile).mockResolvedValueOnce({ ok: true, mine: own() });
    answer([own()], false, own());
    click("Publicar mi perfil");
    expect(await screen.findByText("Listo, ya te ven en la comunidad")).toBeTruthy();
    expect(publishMyProfile).toHaveBeenCalledWith(expect.objectContaining({ name: "Alma Ferreyra", what: "Backend", photo: "data:image/jpeg;base64,/9j/AAAA" }));
  });

  it("keeps what was written when saving fails, and does not resend an unchanged photo", async () => {
    const mine = own({ photo: "/api/comunidad/9/foto?v=a" });
    answer([mine], false, mine);
    render(<CommunityContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Editar mi perfil" }));
    type("Busco", "Un equipo chico");
    click("Guardar cambios");
    expect(await screen.findByText("No pudimos guardar. Intentá de nuevo.")).toBeTruthy();
    expect((screen.getByLabelText("Busco") as HTMLTextAreaElement).value).toBe("Un equipo chico");
    expect(vi.mocked(publishMyProfile).mock.calls[0][0]).not.toHaveProperty("photo");
  });

  it("can stop being shown", async () => {
    answer([own()], false, own());
    render(<CommunityContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Editar mi perfil" }));
    vi.mocked(hideMyProfile).mockResolvedValueOnce({ ok: true, mine: own({ published: false }) });
    answer([], false, own({ published: false }));
    click("Dejar de mostrarlo");
    await waitFor(() => expect(screen.getByText(/Tu perfil ya no se muestra/)).toBeTruthy());
    expect(screen.getByText(/Este es tu lugar/)).toBeTruthy();
  });
});
