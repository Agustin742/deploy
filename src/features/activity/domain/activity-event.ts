/** What a user did, as counted in the owner's metrics. Stored as plain text so a type can be added without a migration. */
export const ACTIVITY_TYPES = ["login", "cv_upload", "report_saved", "reminder_answered"] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** True when an application report counts as saved: it holds more than whitespace. */
export const hasReport = (report: unknown): boolean => typeof report === "string" && report.trim() !== "";
