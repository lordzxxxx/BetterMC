export type RateLimitCheckResult = {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
};

const MAX_TRACKED_KEYS = 2_000;

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(windowMs: number, maxRequests: number) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  private pruneIfNeeded(now: number): void {
    if (this.buckets.size < MAX_TRACKED_KEYS) return;
    for (const [k, timestamps] of this.buckets.entries()) {
      const fresh = timestamps.filter((t) => now - t < this.windowMs);
      if (fresh.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, fresh);
      }
    }
    // Hard cap against distributed IP/key floods where all keys are still active: evict oldest entries
    if (this.buckets.size >= MAX_TRACKED_KEYS) {
      const overflow = this.buckets.size - Math.floor(MAX_TRACKED_KEYS * 0.85);
      let removed = 0;
      for (const k of this.buckets.keys()) {
        this.buckets.delete(k);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  }

  check(key: string, now = Date.now()): RateLimitCheckResult {
    this.pruneIfNeeded(now);
    const recent = (this.buckets.get(key) ?? []).filter(
      (timestamp) => now - timestamp < this.windowMs,
    );
    if (recent.length >= this.maxRequests) {
      this.buckets.set(key, recent);
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1_000, this.windowMs - (now - oldest));
      return {
        allowed: false,
        retryAfterSec: Math.ceil(retryAfterMs / 1_000),
        remaining: 0,
      };
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxRequests - recent.length),
    };
  }

  allow(key: string, now = Date.now()): boolean {
    return this.check(key, now).allowed;
  }

  clear(): void {
    this.buckets.clear();
  }
}
