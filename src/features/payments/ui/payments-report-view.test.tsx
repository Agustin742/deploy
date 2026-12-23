// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { PaymentsReport } from "../domain/payments-report";
import { PaymentsReportView } from "./payments-report-view";

afterEach(cleanup);
const empty: PaymentsReport = { attention: [], month: { charged: 0, received: 0 }, payments: [] };

it("shows first who waits for the founders, with where to solve it", () => {
  render(<PaymentsReportView report={{ ...empty, attention: [{ kind: "make_coach", email: "ana@x.com", name: "Capacitación para coaches" }] }} />);
  expect(screen.getByRole("heading", { name: "Para resolver" })).toBeTruthy();
  expect(screen.getByText("ana@x.com")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Ir a Accesos" }).getAttribute("href")).toBe("/app/admin");
});

it("shows each payment with what is left after the fee, and says when there is none", () => {
  const payment = { id: "1", email: "ana@x.com", name: "Sesión", amount: 51_000, received: 48_909, state: "paid" as const, at: "2026-12-23T15:00:00.000Z" };
  const { rerender } = render(<PaymentsReportView report={{ ...empty, payments: [payment, { ...payment, id: "2", state: "returned" }] }} />);
  expect(screen.getByText("quedan $48.909")).toBeTruthy();
  expect(screen.getByText("Devuelto")).toBeTruthy();
  expect(screen.queryByText("Para resolver")).toBeNull();
  rerender(<PaymentsReportView report={empty} />);
  expect(screen.getByText("Todavía no hay pagos")).toBeTruthy();
});
