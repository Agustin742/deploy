// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReturnPage } from "./return-page";

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("coming back from Mercado Pago", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("says it is ready only once the payment is confirmed", async () => {
    const confirm = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    render(<ReturnPage kind="session" confirm={confirm} enter={vi.fn()} />);
    await wait(0);
    expect(title()).toBe("Estamos confirmando tu pago.");
    expect(screen.queryByRole("button")).toBeNull();
    await wait(3_000);
    expect(title()).toBe("Listo, ya podés elegir el horario.");
    expect(screen.getByRole("button", { name: "Entrar a la plataforma" })).toBeTruthy();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("does not promise the access when Mercado Pago never confirms, and stops asking", async () => {
    const confirm = vi.fn().mockRejectedValue(new Error("down"));
    render(<ReturnPage kind="done" confirm={confirm} enter={vi.fn()} />);
    await wait(60_000);
    expect(title()).toBe("Tu pago está en proceso.");
    expect(confirm).toHaveBeenCalledTimes(5);
  });

  it("asks nothing about a refused payment", async () => {
    const confirm = vi.fn();
    render(<ReturnPage kind="refused" confirm={confirm} enter={vi.fn()} />);
    await wait(0);
    expect(title()).toBe("El pago no se hizo.");
    expect(confirm).not.toHaveBeenCalled();
  });

  it("tells where the link was sent, and lets try again when entering fails", async () => {
    const enter = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue({ mailedTo: "ana@x.com" });
    render(<ReturnPage kind="done" confirm={vi.fn().mockResolvedValue(true)} enter={enter} />);
    await wait(0);
    fireEvent.click(screen.getByRole("button"));
    await wait(0);
    expect(screen.getByRole("alert").textContent).toContain("Probá de nuevo");
    fireEvent.click(screen.getByRole("button"));
    await wait(0);
    expect(title()).toBe("Te mandamos un link para entrar.");
    expect(screen.getByText(/ana@x\.com/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
