import { describe, expect, it } from "vitest";
import { STALL_DAYS, taskAlerts } from "./task-alerts";

const now = new Date("2026-12-20T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe("taskAlerts", () => {
  it("tells about a pending task once with a stable key while it keeps moving", () => {
    expect(taskAlerts([{ id: 7, title: "Hablar con 5 personas", updatedAt: daysAgo(1) }], now)).toEqual([
      { taskId: 7, title: "Hablar con 5 personas", stalledDays: null, keys: ["task:7"] },
    ]);
  });

  it(`marks a task stalled after ${STALL_DAYS} days without changes, keyed by the day it last moved`, () => {
    const [alert] = taskAlerts([{ id: 7, title: "Hablar con 5 personas", updatedAt: daysAgo(STALL_DAYS) }], now);
    expect(alert.stalledDays).toBe(STALL_DAYS);
    // Keeps the plain key too, so moving the task again does not read as something new.
    expect(alert.keys).toEqual(["task:7", "task:7:stalled:2026-12-15"]);
  });

  it("gives a new stall a new key, so it is told again only after the member moved it", () => {
    const first = taskAlerts([{ id: 7, title: "T", updatedAt: daysAgo(10) }], now)[0].keys;
    const later = taskAlerts([{ id: 7, title: "T", updatedAt: daysAgo(6) }], now)[0].keys;
    expect(first[1]).not.toBe(later[1]);
  });
});
