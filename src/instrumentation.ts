/** Runs once per server start, before Next serves requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { migrateOnStart } = await import("@/shared/db/migrate-on-start");
  // Never throws: a failed migration is reported at /api/health while the site keeps serving.
  await migrateOnStart();
}
