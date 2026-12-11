// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StaffSuggestionsView } from "./staff-suggestions-view";

describe("StaffSuggestionsView", () => {
  afterEach(cleanup);

  it("lists each suggestion with who sent it", () => {
    render(
      <StaffSuggestionsView
        isOwner
        suggestions={[
          { id: 2, body: "Un foro de entrevistas", createdAt: "2026-12-10T15:00:00.000Z", name: "Ana", email: "ana@example.com" },
          { id: 1, body: "Modo oscuro", createdAt: "2026-12-09T15:00:00.000Z", name: "", email: "beto@example.com" },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Sugerencias" })).toBeTruthy();
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toContain("Ana");
    expect(items[0]).toContain("ana@example.com");
    expect(items[0]).toContain("Un foro de entrevistas");
    expect(items[1]).toContain("beto@example.com");
    expect(items[1]).toContain("Modo oscuro");
  });

  it("says there are none yet", () => {
    render(<StaffSuggestionsView isOwner={false} suggestions={[]} />);
    expect(screen.getByText("Todavía no hay sugerencias")).toBeTruthy();
    expect(screen.getByText(/Lo que tus usuarios piden/)).toBeTruthy();
  });
});
