/** Runs once per server start, before Next serves requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { migrateOnStart } = await import("@/shared/db/migrate-on-start");
  // In production a failed migration rejects here on purpose: Next then answers 500 instead of serving
  // with a schema that does not match the code.
  await migrateOnStart();
}
