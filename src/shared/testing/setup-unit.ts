import { vi } from "vitest";

// The Server Functions need a session and a database; unit tests talk to fakes instead.
// Tests that care about a call read the mocks (`vi.mocked(applyCommands)`).
vi.mock("@/features/sync/infrastructure/actions", async () => {
  const { blank } = await import("@/features/state/domain/state");
  const { withSyncedName } = await import("@/features/state/domain/with-synced-name");
  return {
    applyCommands: vi.fn(async () => ({ ok: true })),
    loadMyState: vi.fn(async () => ({ ok: true, state: withSyncedName(blank()) })),
  };
});

vi.mock("@/features/activity/infrastructure/actions", () => ({
  recordCvUpload: vi.fn(async () => ({ ok: true })),
  recordReminderAnswer: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/features/follow-up/infrastructure/help-actions", () => ({
  requestHelp: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/features/scheduling/infrastructure/booking-actions", () => ({
  getMyBooking: vi.fn(async () => ({ ok: true, booking: { mentor: null, ready: false, next: null, slots: [], past: [] } })),
  bookSession: vi.fn(async () => ({ ok: false, error: "failed" })),
  cancelMySession: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/member-tasks/infrastructure/member-task-actions", () => ({
  loadMyTasks: vi.fn(async () => ({ ok: true, tasks: [] })),
  tickMyTaskStep: vi.fn(async () => ({ ok: false, error: "failed" })),
  completeMyTask: vi.fn(async () => ({ ok: false, error: "failed" })),
  reopenMyTask: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/plan/infrastructure/coach-variable-actions", () => ({
  loadMyCoachVariableNames: vi.fn(async () => ({ ok: true, names: [] })),
  loadCoachVariables: vi.fn(async () => ({ ok: false, error: "failed" })),
  addCoachVariable: vi.fn(async () => ({ ok: false, error: "failed" })),
  removeCoachVariable: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/scheduling/infrastructure/agenda-actions", () => ({
  saveAvailability: vi.fn(async () => ({ ok: false, error: "failed" })),
  cancelSession: vi.fn(async () => ({ ok: false, error: "failed" })),
}));
