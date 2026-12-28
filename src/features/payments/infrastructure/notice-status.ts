export type NoticeResult = "accepted" | "refused" | "failed";
export type NoticeStatus = Partial<Record<NoticeResult, { at: string; error?: string }>>;

/**
 * The last notice of Mercado Pago of each result since the server started, read by an owner in
 * `/api/health`: Hostinger keeps no runtime logs. Kept apart so that a false notice, which anyone can
 * send, never hides a good one. On globalThis because each route can be its own bundle.
 */
const STATUS_KEY = Symbol.for("deploy-your-career.notice-status");
type StatusHolder = { [STATUS_KEY]?: NoticeStatus };

export const readNotices = (): NoticeStatus => (globalThis as StatusHolder)[STATUS_KEY] ?? {};

export function recordNotice(result: NoticeResult, at: Date, error?: string): void {
  (globalThis as StatusHolder)[STATUS_KEY] = { ...readNotices(), [result]: { at: at.toISOString(), ...(error && { error }) } };
}

export function resetNotices(): void {
  delete (globalThis as StatusHolder)[STATUS_KEY];
}
