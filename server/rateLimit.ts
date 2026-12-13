/**
 * Fixed-window rate limiting in process memory (D-07).
 *
 * Specs use the `N/h` and `N/d` syntax (`RATE_LIMIT_CONTACT=5/h`,
 * `RATE_LIMIT_LEADS=5/h,20/d`). Each process keeps its own counters, like the
 * Django `LocMemCache`. Exceeding any window returns the seconds until it
 * resets, for the `Retry-After` header of the 429.
 */

const WINDOW_SECONDS = { h: 3600, d: 86400 } as const;
const SPEC_RE = /^(\d+)\/(h|d)$/;
const MAX_ENTRIES = 10_000;

export interface RateRule {
  limit: number;
  windowSeconds: number;
}

/**
 * Parses `"5/h,20/d"` into its windows.
 *
 * @throws Error - When the spec is empty or has an invalid part.
 */
export function parseRateLimitSpec(spec: string): RateRule[] {
  const rules = spec.split(",").map((part) => {
    const match = SPEC_RE.exec(part.trim());
    if (!match) throw new Error(`Invalid rate-limit spec: '${spec}'`);
    return {
      limit: Number(match[1]),
      windowSeconds: WINDOW_SECONDS[match[2] as keyof typeof WINDOW_SECONDS],
    };
  });
  if (rules.length === 0) throw new Error(`Empty rate-limit spec: '${spec}'`);
  return rules;
}

export type RateDecision =
  { allowed: true; retryAfter: 0 } | { allowed: false; retryAfter: number };

/** In-memory fixed-window counters, keyed by scope, identity and window. */
export class RateLimiter {
  private readonly counters = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  /**
   * Registers one hit for `identity` and decides whether it passes.
   *
   * @param scope - Separates the counters of each endpoint.
   * @param identity - Hashed client IP.
   * @param spec - Windows in the `parseRateLimitSpec` format.
   */
  hit(scope: string, identity: string, spec: string): RateDecision {
    const nowSeconds = Math.floor(this.now() / 1000);
    this.sweep(nowSeconds);
    for (const { limit, windowSeconds } of parseRateLimitSpec(spec)) {
      const bucket = Math.floor(nowSeconds / windowSeconds);
      const key = `rl:${scope}:${identity}:${bucket}:${windowSeconds}`;
      const resetAt = (bucket + 1) * windowSeconds;
      const entry = this.counters.get(key);
      const count = entry && entry.expiresAt > nowSeconds ? entry.count + 1 : 1;
      this.counters.set(key, { count, expiresAt: resetAt });
      if (count > limit) {
        return { allowed: false, retryAfter: Math.max(resetAt - nowSeconds, 1) };
      }
    }
    return { allowed: true, retryAfter: 0 };
  }

  /** Forgets every counter (tests). */
  clear(): void {
    this.counters.clear();
  }

  /** Drops expired counters once the map grows past its cap. */
  private sweep(nowSeconds: number): void {
    if (this.counters.size < MAX_ENTRIES) return;
    for (const [key, entry] of this.counters) {
      if (entry.expiresAt <= nowSeconds) this.counters.delete(key);
    }
    if (this.counters.size >= MAX_ENTRIES) {
      const excess = this.counters.size - MAX_ENTRIES + 1;
      let removed = 0;
      for (const key of this.counters.keys()) {
        if (removed++ >= excess) break;
        this.counters.delete(key);
      }
    }
  }
}
