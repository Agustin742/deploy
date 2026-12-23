// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
const cancel = vi.fn();
vi.mock("../infrastructure/my-plan-actions", () => ({ loadMyPlan: () => load(), cancelMyPlan: () => cancel() }));

import type { MyPlan } from "../domain/my-plan";
import { MyPlanContainer } from "./my-plan-container";

const PAID = "2099-01-30T15:00:00.000Z";
const LATER = "2099-02-06T15:00:00.000Z";
const running: MyPlan = {
  accessUntil: LATER,
  subscription: { name: "Plataforma sin coach", amount: 25_000, state: "active", paidUntil: PAID, openAfterCancel: PAID },
  payments: [{ id: "1", name: "Plataforma sin coach", amount: 25_000, paidAt: "2098-12-30T15:00:00.000Z", returned: false }],
};
const ok = (plan: MyPlan) => ({ ok: true, plan });
const open = async (plan: MyPlan) => {
  load.mockResolvedValue(ok(plan));
  render(<MyPlanContainer />);
  await screen.findByText("Lo que pagaste");
};
const withState = (patch: Partial<NonNullable<MyPlan["subscription"]>>): MyPlan => ({ ...running, subscription: { ...running.subscription!, ...patch } });

describe("Mi plan", () => {
  beforeEach(() => {
    load.mockReset();
    cancel.mockReset();
  });
  afterEach(cleanup);

  it("shows the next charge and what was paid", async () => {
    await open(running);
    expect(screen.getByRole("heading", { name: "El próximo cobro es el 30 de enero de 2099" })).toBeTruthy();
    expect(screen.getByText("30 de diciembre de 2098")).toBeTruthy();
    expect(screen.getByText("$25.000")).toBeTruthy();
  });

  it("asks before cancelling and says until when they can come in", async () => {
    await open(running);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/hasta el 30 de enero de 2099/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Seguir con mi plan" }));
    expect(cancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    cancel.mockResolvedValue(ok({ ...withState({ state: "cancelled" }), accessUntil: PAID }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar suscripción" }));
    expect(await screen.findByRole("heading", { name: "Podés entrar hasta el 30 de enero de 2099" })).toBeTruthy();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Cancelar suscripción" })).toBeNull();
  });

  it("does not say it was cancelled when it could not", async () => {
    await open(running);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    cancel.mockResolvedValue({ ok: false, error: "failed" });
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Cancelar suscripción" }));
    await waitFor(() => expect(dialog.getByText(/No pudimos cancelarla/)).toBeTruthy());
    expect(screen.getByRole("heading", { name: /El próximo cobro/ })).toBeTruthy();
  });

  it("does not say a charge failed while it may still come in", async () => {
    await open(withState({ state: "due", paidUntil: "2020-01-01T00:00:00.000Z" }));
    expect(screen.getByRole("heading", { name: "Estamos esperando el cobro de este mes" })).toBeTruthy();
    expect(screen.queryByText(/No pudimos cobrar/)).toBeNull();
  });

  it("warns that the access ends now when the last month is not paid", async () => {
    await open(withState({ state: "late", paidUntil: "2020-01-01T00:00:00.000Z", openAfterCancel: "2020-01-01T00:00:00.000Z" }));
    expect(screen.getByRole("heading", { name: "No pudimos cobrar este mes" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    expect(within(screen.getByRole("dialog")).getByText(/Tu acceso termina ahora/)).toBeTruthy();
  });

  it("offers nothing to cancel without a subscription", async () => {
    await open({ accessUntil: PAID, subscription: null, payments: [] });
    expect(screen.getByRole("heading", { name: "Podés entrar hasta el 30 de enero de 2099" })).toBeTruthy();
    expect(screen.getByText("Todavía no hay pagos.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Cancelar/ })).toBeNull();
  });

  it("lets try again when it does not load", async () => {
    load.mockRejectedValueOnce(new Error("down")).mockResolvedValue(ok(running));
    render(<MyPlanContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Lo que pagaste")).toBeTruthy();
  });
});
