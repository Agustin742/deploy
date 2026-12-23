// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cancel = vi.fn();
vi.mock("../infrastructure/my-plan-actions", () => ({ cancelMyPlan: () => cancel() }));
vi.mock("@/features/auth/ui/auth-client", () => ({ authClient: { signOut: vi.fn() } }));

import type { EndedAccess } from "../domain/ended-access";
import { EndedAccessContainer } from "./ended-access-container";

const show = (initial: EndedAccess) => render(<EndedAccessContainer email="ana@x.com" initial={initial} />);
const time = (charging: "waiting" | "unpaid" | null): EndedAccess => ({ reason: "time", endedAt: "2026-12-20T15:00:00.000Z", charging });
const pricesLink = () => screen.queryByRole("link", { name: "Ver cómo seguir" });

describe("access that ended", () => {
  beforeEach(() => cancel.mockReset());
  afterEach(cleanup);

  it("says when it ended, that the data is kept and where to go on", () => {
    show(time(null));
    expect(screen.getByRole("heading", { name: "Tu acceso terminó el 20 de diciembre de 2026" })).toBeTruthy();
    expect(screen.getByText("Tus datos están guardados.")).toBeTruthy();
    expect(pricesLink()?.getAttribute("href")).toBe("/empleo#precios");
    expect(screen.getByRole("button", { name: "Salir" })).toBeTruthy();
  });

  it("lets cancel a subscription that could not be charged, and only then go on", async () => {
    show(time("unpaid"));
    expect(pricesLink()).toBeNull();
    cancel.mockResolvedValueOnce({ ok: false, error: "failed" }).mockResolvedValueOnce({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    expect(await screen.findByText(/No pudimos cancelarla/)).toBeTruthy();
    expect(pricesLink()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    expect(await screen.findByRole("link", { name: "Ver cómo seguir" })).toBeTruthy();
  });

  it("asks nobody to pay twice while the payment is on its way", () => {
    show(time("waiting"));
    expect(screen.getByRole("heading", { name: "Estamos esperando tu pago" })).toBeTruthy();
    expect(pricesLink()).toBeNull();
  });

  it("sends the clients of a coach whose time ended to write to us", () => {
    show({ reason: "coach" });
    expect(screen.getByRole("link", { name: "Escribirnos por WhatsApp" }).getAttribute("href")).toContain("wa.me");
    expect(pricesLink()).toBeNull();
  });
});
