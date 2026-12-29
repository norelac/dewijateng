import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  extractClientIp,
  resetRateLimitStore,
  resolveRateLimitRule,
} from '@/lib/rateLimit';

describe('lib/rateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  describe('resolveRateLimitRule', () => {
    it('mengembalikan null untuk rute non-API dan /api/openapi.json', () => {
      expect(resolveRateLimitRule('/transparansi', 'GET')).toBeNull();
      expect(resolveRateLimitRule('/api/openapi.json', 'GET')).toBeNull();
    });

    it('memilih tier auth, write, dan read sesuai path & method', () => {
      expect(resolveRateLimitRule('/api/auth/login', 'POST')).toMatchObject({
        tier: 'auth',
        limit: 10,
      });
      expect(resolveRateLimitRule('/api/reports', 'POST')).toMatchObject({
        tier: 'write',
        limit: 30,
      });
      expect(resolveRateLimitRule('/api/villages', 'GET')).toMatchObject({
        tier: 'read',
        limit: 60,
      });
    });
  });

  describe('extractClientIp', () => {
    it('mengambil IP pertama dari x-forwarded-for atau fallback x-real-ip', () => {
      const h1 = new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' });
      expect(extractClientIp(h1)).toBe('203.0.113.10');

      const h2 = new Headers({ 'x-real-ip': '198.51.100.25' });
      expect(extractClientIp(h2)).toBe('198.51.100.25');

      expect(extractClientIp(new Headers())).toBe('127.0.0.1');
    });
  });

  describe('checkRateLimit & buildRateLimitHeaders', () => {
    it('mengizinkan permintaan sampai batas kuota lalu menolak dengan retryAfter', () => {
      const store = new Map<string, number[]>();
      const rule = { tier: 'auth' as const, limit: 3, windowMs: 60_000 };
      const t0 = 1_700_000_000_000;

      const r1 = checkRateLimit('1.1.1.1:auth', rule, t0, store);
      const r2 = checkRateLimit('1.1.1.1:auth', rule, t0 + 1_000, store);
      const r3 = checkRateLimit('1.1.1.1:auth', rule, t0 + 2_000, store);
      const r4 = checkRateLimit('1.1.1.1:auth', rule, t0 + 3_000, store);

      expect(r1).toMatchObject({ allowed: true, remaining: 2 });
      expect(r2).toMatchObject({ allowed: true, remaining: 1 });
      expect(r3).toMatchObject({ allowed: true, remaining: 0 });
      expect(r4.allowed).toBe(false);
      expect(r4.remaining).toBe(0);
      expect(r4.retryAfterSeconds).toBe(57);

      const headers = buildRateLimitHeaders(r4);
      expect(headers['X-RateLimit-Limit']).toBe('3');
      expect(headers['X-RateLimit-Remaining']).toBe('0');
      expect(headers['Retry-After']).toBe('57');
    });

    it('mengisolasi kuota antar IP dan mereset setelah jendela waktu lewat', () => {
      const store = new Map<string, number[]>();
      const rule = { tier: 'read' as const, limit: 1, windowMs: 10_000 };
      const t0 = 1_700_000_000_000;

      expect(checkRateLimit('10.0.0.1:read', rule, t0, store).allowed).toBe(true);
      expect(checkRateLimit('10.0.0.1:read', rule, t0 + 1_000, store).allowed).toBe(false);
      expect(checkRateLimit('10.0.0.2:read', rule, t0 + 1_000, store).allowed).toBe(true);

      // Setelah jendela 10 detik berlalu, IP pertama kembali diizinkan
      expect(checkRateLimit('10.0.0.1:read', rule, t0 + 10_001, store).allowed).toBe(true);
    });
  });
});
