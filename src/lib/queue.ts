import type { PostQueue } from "@/types";

export const QUEUE_INTERVALS = [
  [60, "every hour"],
  [120, "every 2 hours"],
  [240, "every 4 hours"],
  [480, "every 8 hours"],
  [720, "every 12 hours"],
  [1440, "once a day"],
] as const;

/** Rough wait for each place in the queue, such as "in about 4 hours". */
export function queueWaits(queue: PostQueue, count: number, now = Date.now()): string[] {
  const step = queue.interval_minutes * 60_000;
  const last = queue.last_attempt_at ? Date.parse(queue.last_attempt_at) : -Infinity;
  const first = Math.max(now, last + step);
  return Array.from({ length: count }, (_, place) => {
    const minutes = Math.round((first + place * step - now) / 60_000);
    if (minutes < 10) return "within about 10 minutes";
    if (minutes < 60) return `in about ${minutes} minutes`;
    const hours = Math.round(minutes / 60);
    if (hours < 48) return `in about ${hours} hour${hours === 1 ? "" : "s"}`;
    return `in about ${Math.round(hours / 24)} days`;
  });
}
