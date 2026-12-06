import { describe, expect, it, vi } from "vitest";
import { migrateOnStart } from "./migrate-on-start";

const silent = () => ({ info: vi.fn(), warn: vi.fn() });

describe("migrateOnStart without a database", () => {
  it("does nothing during next build", async () => {
    const log = silent();
    await expect(migrateOnStart({ NEXT_PHASE: "phase-production-build", NODE_ENV: "production" }, undefined, log)).resolves.toBeUndefined();
    expect(log.info).not.toHaveBeenCalled();
    expect(log.warn).not.toHaveBeenCalled();
  });

  it("fails the production start when DATABASE_URL is missing", async () => {
    await expect(migrateOnStart({ NODE_ENV: "production" }, undefined, silent())).rejects.toThrow(/DATABASE_URL is required/);
  });

  it("only warns in development, so pages without a database still work", async () => {
    const log = silent();
    await expect(migrateOnStart({ NODE_ENV: "development" }, undefined, log)).resolves.toBeUndefined();
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining("DATABASE_URL is required"));
  });
});
