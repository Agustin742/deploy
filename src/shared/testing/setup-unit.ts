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
  getMyBooking: vi.fn(async () => ({ ok: true, booking: { mentor: null, ready: false, next: null, slots: [], past: [], sessionPrice: null, paidSessions: 0 } })),
  bookSession: vi.fn(async () => ({ ok: false, error: "failed" })),
  cancelMySession: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/payments/infrastructure/my-plan-actions", () => ({
  loadMyPlan: vi.fn(async () => ({ ok: true, plan: { accessUntil: null, subscription: null, payments: [] } })),
  cancelMyPlan: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/member-tasks/infrastructure/member-task-actions", () => ({
  loadMyTasks: vi.fn(async () => ({ ok: true, tasks: [] })),
  tickMyTaskStep: vi.fn(async () => ({ ok: false, error: "failed" })),
  completeMyTask: vi.fn(async () => ({ ok: false, error: "failed" })),
  reopenMyTask: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/events/infrastructure/event-actions", () => ({
  loadEvents: vi.fn(async () => ({ ok: true, events: [] })),
  setGoing: vi.fn(async () => ({ ok: false, error: "failed" })),
  saveEvent: vi.fn(async () => ({ ok: false, error: "failed" })),
  setHostGoing: vi.fn(async () => ({ ok: false, error: "failed" })),
  removeEvent: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/community/infrastructure/community-actions", () => ({
  loadPeople: vi.fn(async () => ({ ok: true, people: [], more: false, mine: null })),
  loadPerson: vi.fn(async () => ({ ok: true, person: null })),
  publishMyProfile: vi.fn(async () => ({ ok: false, error: "failed" })),
  hideMyProfile: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/community/infrastructure/board-actions", () => {
  const failed = () => vi.fn(async () => ({ ok: false, error: "failed" }));
  const me = { published: false, staff: false, full: false, contact: "", face: null };
  return {
    loadBoard: vi.fn(async () => ({ ok: true, board: { me, posters: [], notes: [], more: false, offer: null, news: null } })),
    loadPastNotes: vi.fn(async () => ({ ok: true, notes: [] })),
    pinNote: failed(),
    answerNote: failed(),
    withdrawAnswer: failed(),
    removeAnswer: failed(),
    removeNote: failed(),
    solveNote: failed(),
    markNewsSeen: failed(),
    pinOffer: failed(),
    skipOffer: failed(),
  };
});

// next/font only works inside a Next build.
vi.mock("@/features/community/ui/board/fonts", () => ({ handFonts: "", handOf: () => "cursive" }));

vi.mock("@/features/plan/infrastructure/coach-variable-actions", () => ({
  loadMyCoachAreas: vi.fn(async () => ({ ok: true, areas: [] })),
  loadCoachVariables: vi.fn(async () => ({ ok: false, error: "failed" })),
  addCoachVariable: vi.fn(async () => ({ ok: false, error: "failed" })),
  removeCoachVariable: vi.fn(async () => ({ ok: false, error: "failed" })),
}));

vi.mock("@/features/scheduling/infrastructure/agenda-actions", () => ({
  saveAvailability: vi.fn(async () => ({ ok: false, error: "failed" })),
  cancelSession: vi.fn(async () => ({ ok: false, error: "failed" })),
}));
