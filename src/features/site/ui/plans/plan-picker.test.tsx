// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PlanPicker, type BuyPlan } from "./plan-picker";

afterEach(cleanup);

const band = (name: RegExp) => screen.getByRole("button", { name });
const panelOf = (name: RegExp) => document.getElementById(band(name).getAttribute("aria-controls")!)!;
const type = (panel: HTMLElement, index: number, value: string) => fireEvent.change(panel.querySelectorAll("input")[index], { target: { value } });

it("opens one option at a time", () => {
  render(<PlanPicker buy={vi.fn<BuyPlan>()} />);
  expect(band(/Busco trabajo/).getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(band(/Soy coach/));
  expect(band(/Busco trabajo/).getAttribute("aria-expanded")).toBe("false");
  expect(band(/Soy coach/).getAttribute("aria-expanded")).toBe("true");
});

it("sends both emails for a subscription and says why it cannot go on", async () => {
  const buy = vi.fn<BuyPlan>(async () => ({ ok: false, error: "already_enabled" }));
  render(<PlanPicker buy={buy} />);
  const panel = panelOf(/Busco trabajo/);
  type(panel, 0, "ana@x.com");
  type(panel, 1, "ana.mp@x.com");
  fireEvent.submit(panel.querySelector("form")!);
  await waitFor(() => expect(panel.querySelector('[role="alert"]')!.textContent).toMatch(/ya está habilitado/));
  expect(buy).toHaveBeenCalledWith({ planId: "solo", email: "ana@x.com", payerEmail: "ana.mp@x.com" });
});

it("asks for one email when the coach pays the whole year", async () => {
  const buy = vi.fn<BuyPlan>(async () => ({ ok: false, error: "failed" }));
  render(<PlanPicker buy={buy} />);
  fireEvent.click(band(/Soy coach/));
  const panel = panelOf(/Soy coach/);
  fireEvent.click(screen.getByRole("button", { name: "Por año" }));
  expect(panel.textContent).toContain("$500.000");
  expect(panel.querySelectorAll("input")).toHaveLength(1);
  type(panel, 0, "ana@x.com");
  fireEvent.submit(panel.querySelector("form")!);
  await waitFor(() => expect(buy).toHaveBeenCalledWith({ planId: "coach-year", email: "ana@x.com", payerEmail: "ana@x.com" }));
});
