// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CountryPrice } from "./country-price";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

it("shows the price of the chosen country, also to screen readers", () => {
  const prices = [
    { country: "Argentina", amount: "ARS 10", note: "Antes ARS 12" },
    { country: "Chile", amount: "CLP 20", note: "Antes CLP 24" },
  ];
  render(
    <CountryPrice id="precio" title="Una sesión en" prices={prices} tone="lime">
      <p>Condiciones</p>
    </CountryPrice>,
  );
  expect(screen.getByRole("heading").textContent).toContain("Una sesión en Argentina");
  fireEvent.click(screen.getByRole("button", { name: "Chile" }));
  expect(screen.getByRole("heading").textContent).toContain("Una sesión en Chile");
  expect(screen.getByText(/Antes CLP 24/)).toBeTruthy();
  expect(screen.getByText(/Chile: CLP 20\./)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Chile" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Argentina" }).getAttribute("aria-pressed")).toBe("false");
});
