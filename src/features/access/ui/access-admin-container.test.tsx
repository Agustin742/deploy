// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const add = vi.fn();
const remove = vi.fn();
const setRole = vi.fn();
const setMentor = vi.fn();
vi.mock("../infrastructure/admin-actions", () => ({
  addAllowedEmail: (...args: unknown[]) => add(...args),
  removeAllowedEmail: (...args: unknown[]) => remove(...args),
  setEntryRole: (...args: unknown[]) => setRole(...args),
  setEntryMentor: (...args: unknown[]) => setMentor(...args),
}));

import type { AllowedEmailView } from "../domain/allowed-email-view";
import { AccessAdminContainer } from "./access-admin-container";

const entry = (email: string, extra: Partial<AllowedEmailView> = {}): AllowedEmailView => ({
  email,
  addedBy: "owner@example.com",
  createdAt: "2026-11-22T00:00:00.000Z",
  role: "member",
  mentorEmail: null,
  ...extra,
});

describe("AccessAdminContainer", () => {
  beforeEach(() => {
    for (const fn of [add, remove, setRole, setMentor]) fn.mockReset();
  });
  afterEach(cleanup);

  it("adds an email as a member by default and shows the list returned by the server", async () => {
    add.mockResolvedValue({ ok: true, emails: [entry("ana@example.com")] });
    render(<AccessAdminContainer viewer="owner" owners={["owner@example.com"]} initialEmails={[]} />);
    fireEvent.change(screen.getByLabelText("Dar acceso a un email"), { target: { value: "Ana@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar acceso" }));
    await waitFor(() => expect(screen.getByText("ana@example.com")).toBeTruthy());
    expect(add).toHaveBeenCalledWith("Ana@Example.com", "member");
  });

  it("removes an email", async () => {
    remove.mockResolvedValue({ ok: true, emails: [] });
    render(<AccessAdminContainer viewer="owner" owners={[]} initialEmails={[entry("ana@example.com")]} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar acceso a ana@example.com" }));
    await waitFor(() => expect(screen.queryByText("ana@example.com")).toBeNull());
    expect(remove).toHaveBeenCalledWith("ana@example.com");
  });

  it("shows the server error and keeps the list", async () => {
    add.mockResolvedValue({ ok: false, error: "invalid_email" });
    render(<AccessAdminContainer viewer="owner" owners={[]} initialEmails={[entry("ana@example.com")]} />);
    fireEvent.change(screen.getByLabelText("Dar acceso a un email"), { target: { value: "x@y.zz" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar acceso" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("no parece válido"));
    expect(screen.getByText("ana@example.com")).toBeTruthy();
  });

  it("shows the owner the admins with how many members each follows, and role controls", async () => {
    const emails = [
      entry("admin@example.com", { role: "admin" }),
      entry("ana@example.com", { mentorEmail: "admin@example.com" }),
      entry("bea@example.com"),
    ];
    setRole.mockResolvedValue({ ok: true, emails });
    render(<AccessAdminContainer viewer="owner" owners={["owner@example.com"]} initialEmails={emails} />);
    const admins = screen.getByRole("region", { name: "Admins 1" });
    expect(within(admins).getByText("admin@example.com")).toBeTruthy();
    expect(admins.textContent).toContain("1 usuario a cargo");
    expect(screen.getByRole("heading", { name: "Usuarios 2" })).toBeTruthy();
    expect(within(admins).getByRole("link", { name: "Ver métricas de los usuarios de admin@example.com" }).getAttribute("href")).toBe(
      "/app/admin/metricas?mentor=admin%40example.com",
    );
    expect(screen.getByLabelText("Quién acompaña a ana@example.com").textContent).toContain("admin@example.com");

    fireEvent.click(within(admins).getByRole("button", { name: "Quitar rol de admin a admin@example.com" }));
    await waitFor(() => expect(setRole).toHaveBeenCalledWith("admin@example.com", "member"));
    expect(screen.getByRole("group", { name: "Rol" })).toBeTruthy();
    expect(screen.getByText("owner@example.com")).toBeTruthy();
  });

  it("adds an admin when the owner picks the Admin role", async () => {
    add.mockResolvedValue({ ok: true, emails: [entry("admin@example.com", { role: "admin" })] });
    render(<AccessAdminContainer viewer="owner" owners={[]} initialEmails={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Admin" }));
    expect(screen.getByRole("button", { name: "Admin" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText("Dar acceso a un email"), { target: { value: "admin@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar acceso" }));
    await waitFor(() => expect(add).toHaveBeenCalledWith("admin@example.com", "admin"));
    // Back to the safer default after adding.
    await waitFor(() => expect(screen.getByRole("button", { name: "Usuario" }).getAttribute("aria-pressed")).toBe("true"));
  });

  it("filters long lists by email", () => {
    const emails = Array.from({ length: 7 }, (_, i) => entry(`persona${i}@example.com`));
    render(<AccessAdminContainer viewer="owner" owners={[]} initialEmails={[...emails, entry("zoe@example.com")]} />);
    fireEvent.change(screen.getByLabelText("Buscar por email"), { target: { value: "ZOE" } });
    expect(screen.getByText("zoe@example.com")).toBeTruthy();
    expect(screen.queryByText("persona0@example.com")).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar por email"), { target: { value: "nadie" } });
    expect(screen.getByText("Ningún usuario coincide con la búsqueda.")).toBeTruthy();
  });

  it("shows an admin only their members, with no role, mentor or owner controls", () => {
    render(
      <AccessAdminContainer
        viewer="admin"
        owners={[]}
        initialEmails={[entry("ana@example.com", { mentorEmail: "admin@example.com", addedBy: "admin@example.com" })]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Mis usuarios 1" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Rol" })).toBeNull();
    expect(screen.queryByRole("region", { name: /Admins/ })).toBeNull();
    expect(screen.queryByText(/Owners?:/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Hacer admin a ana@example.com" })).toBeNull();
    expect(screen.queryByLabelText("Quién acompaña a ana@example.com")).toBeNull();
    expect(screen.getByRole("button", { name: "Quitar acceso a ana@example.com" })).toBeTruthy();
  });
});
