// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadMyTasks } from "@/features/member-tasks/infrastructure/member-task-actions";
import { resetAppStore } from "@/features/state/store/testing";
import { SummaryTab } from "./summary-tab";

describe("SummaryTab", () => {
  beforeEach(() => resetAppStore());
  afterEach(cleanup);

  it("shows the member's tasks even before they load any application", async () => {
    vi.mocked(loadMyTasks).mockResolvedValueOnce({
      ok: true,
      tasks: [
        {
          id: 1,
          title: "Actualizar el titular",
          description: "",
          wantsDeliverable: false,
          steps: [],
          deliverable: "",
          doneAt: null,
          createdAt: "2026-12-10T15:00:00.000Z",
          authorEmail: "carla@example.com",
        },
      ],
    });
    render(<SummaryTab onNavigate={() => {}} />);
    expect(await screen.findByRole("heading", { name: "Actualizar el titular" })).toBeTruthy();
  });
});
