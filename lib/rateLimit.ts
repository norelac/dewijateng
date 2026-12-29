// ==============================================================================
// DEWI JATENG - Sliding-Window Rate Limiter (Throttling)
// Kompatibel dengan Edge Runtime (Next.js middleware) dan Node.js.
// ==============================================================================

export interface RateLimitRule {
  tier: 'auth' | 'write' | 'read';
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  tier: RateLimitRule['tier'];
  limit: number;
  remaining: number;
  /** Epoch timestamp (detik) saat jendela rate-limit kembali terbuka. */
  resetAt: number;
  retryAfterSeconds: number;
}

const DEFAULT_WINDOW_MS = 60_000;
const MAX_STORE_ENTRIES = 5_000;

const globalStore = new Map<string, number[]>();

/** Menentukan aturan throttling berdasarkan path dan HTTP method. */
export function resolveRateLimitRule(pathname: string, method: string): RateLimitRule | null {
  if (!pathname.startsWith('/api/')) return null;

  // Spesifikasi OpenAPI dibebaskan agar dokumentasi Swagger UI tidak menguras kuota.
  if (pathname === '/api/openapi.json') return null;

  const upperMethod = method.toUpperCase();

  // Endpoint login dibatasi paling ketat untuk mencegah brute-force sekaligus mudah didemokan (429).
  if (pathname === '/api/auth/login' && upperMethod === 'POST') {
    return { tier: 'auth', limit: 10, windowMs: DEFAULT_WINDOW_MS };
  }

  // Endpoint mutasi (POST/PATCH/PUT/DELETE)
  if (upperMethod === 'POST' || upperMethod === 'PATCH' || upperMethod === 'PUT' || upperMethod === 'DELETE') {
    return { tier: 'write', limit: 30, windowMs: DEFAULT_WINDOW_MS };
  }

  // Endpoint baca publik/terproteksi (GET/HEAD/OPTIONS)
  return { tier: 'read', limit: 60, windowMs: DEFAULT_WINDOW_MS };
}

/** Mengambil alamat IP klien secara aman dari header proxy/Vercel. */
export function extractClientIp(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

function pruneStoreIfNeeded(store: Map<string, number[]>, now: number, windowMs: number): void {
  if (store.size <= MAX_STORE_ENTRIES) return;
  const cutoff = now - windowMs;
  store.forEach((timestamps, key) => {
    const active = timestamps.filter((t: number) => t > cutoff);
    if (active.length === 0) {
      store.delete(key);
    } else {
      store.set(key, active);
    }
  });
}

/**
 * Mengevaluasi dan mencatat request pada sliding window.
 * Menerima `now` & `store` opsional untuk kemudahan unit testing deterministik.
 */
export function checkRateLimit(
  key: string,
  rule: RateLimitRule,
  now: number = Date.now(),
  store: Map<string, number[]> = globalStore
): RateLimitResult {
  pruneStoreIfNeeded(store, now, rule.windowMs);

  const windowStart = now - rule.windowMs;
  const existing = store.get(key) || [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= rule.limit) {
    const oldest = active[0] ?? now;
    const resetMs = oldest + rule.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));

    store.set(key, active);

    return {
      allowed: false,
      tier: rule.tier,
      limit: rule.limit,
      remaining: 0,
      resetAt: Math.ceil(resetMs / 1000),
      retryAfterSeconds,
    };
  }

  active.push(now);
  store.set(key, active);

  const oldest = active[0] ?? now;
  const resetMs = oldest + rule.windowMs;

  return {
    allowed: true,
    tier: rule.tier,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - active.length),
    resetAt: Math.ceil(resetMs / 1000),
    retryAfterSeconds: 0,
  };
}

/** Membentuk header standar HTTP Rate Limit. */
export function buildRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.resetAt),
    'X-RateLimit-Policy': `${result.tier}; limit=${result.limit}; window=60s`,
  };
  if (!result.allowed && result.retryAfterSeconds > 0) {
    headers['Retry-After'] = String(result.retryAfterSeconds);
  }
  return headers;
}

/** Menghapus state rate limiter global (khusus keperluan testing). */
export function resetRateLimitStore(): void {
  globalStore.clear();
}
