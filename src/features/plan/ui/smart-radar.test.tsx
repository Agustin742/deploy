// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SmartRadar } from "./smart-radar";

const area = (name: string, done: number, total: number) => ({ name, done, total, pct: Math.round((done / total) * 100) });
const three = [area("Mejora continua", 1, 2), area("Inglés", 2, 2), area("Investigación de puestos", 0, 1)];

afterEach(cleanup);

describe("SmartRadar", () => {
  it("draws one axis per area and describes it in text", () => {
    render(<SmartRadar areas={three} />);
    expect(screen.getByRole("img", { name: "Rombo de avance por área: Mejora continua 50%, Inglés 100%, Investigación de puestos 0%" })).toBeTruthy();
    const list = within(screen.getByRole("list", { name: "Avance por área" }));
    expect(list.getByText("Inglés").closest("li")?.textContent).toContain("2 de 2 hechos (100%)");
  });

  it("shows an area's numbers on hover or focus", () => {
    render(<SmartRadar areas={three} />);
    fireEvent.mouseEnter(screen.getByTestId("radar-point-0"));
    expect(screen.getByRole("tooltip").textContent).toBe("Mejora continua1 de 2 hechos (50%)");
    fireEvent.mouseLeave(screen.getByTestId("radar-point-0"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("asks for three areas before drawing, and for an area when there is none", () => {
    render(<SmartRadar areas={three.slice(0, 2)} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("El rombo aparece cuando tus objetivos estén en 3 áreas o más.")).toBeTruthy();
    cleanup();
    render(<SmartRadar areas={[]} />);
    expect(screen.getByText("Elegí un área en tus objetivos para ver tu avance por área.")).toBeTruthy();
  });
});
