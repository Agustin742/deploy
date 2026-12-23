/** Purchases one address can try in an hour, refused ones included. */
export const MAX_ATTEMPTS_PER_HOUR = 8;

const HOUR_MS = 60 * 60 * 1000;
/** Addresses remembered at most, so the memory cannot grow without end. */
const MAX_ADDRESSES = 5_000;

/**
 * Counts attempts by address, in memory: enough to stop someone from trying emails one after another,
 * to learn who has access or to use up the attempts of another person.
 */
export function createAttemptLimit(perHour = MAX_ATTEMPTS_PER_HOUR) {
  const attempts = new Map<string, number[]>();
  return (address: string, now: number): boolean => {
    const recent = (attempts.get(address) ?? []).filter((at) => at > now - HOUR_MS);
    if (recent.length >= perHour) return false;
    recent.push(now);
    attempts.delete(address);
    attempts.set(address, recent);
    if (attempts.size > MAX_ADDRESSES) attempts.delete(attempts.keys().next().value!);
    return true;
  };
}
