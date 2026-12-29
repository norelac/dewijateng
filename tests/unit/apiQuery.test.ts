import { describe, expect, it } from 'vitest';
import {
  buildPaginationMeta,
  parsePagination,
  parseSort,
} from '@/lib/apiQuery';

describe('lib/apiQuery', () => {
  describe('parsePagination', () => {
    it('menggunakan nilai default ketika parameter tidak disertakan', () => {
      const res = parsePagination(new URLSearchParams());
      expect(res).toEqual({ page: 1, limit: 20, offset: 0 });
    });

    it('menghitung offset dengan benar dan membatasi nilai limit pada batas min/max', () => {
      const page3 = parsePagination(new URLSearchParams('page=3&limit=15'));
      expect(page3).toEqual({ page: 3, limit: 15, offset: 30 });

      const clampedMax = parsePagination(new URLSearchParams('page=2&limit=9999'), {
        defaultLimit: 20,
        maxLimit: 100,
      });
      expect(clampedMax).toEqual({ page: 2, limit: 100, offset: 100 });

      const clampedMin = parsePagination(new URLSearchParams('page=-5&limit=0'));
      expect(clampedMin).toEqual({ page: 1, limit: 1, offset: 0 });
    });

    it('menangani input non-numerik secara aman', () => {
      const res = parsePagination(new URLSearchParams('page=abc&limit=xyz'));
      expect(res).toEqual({ page: 1, limit: 20, offset: 0 });
    });
  });

  describe('buildPaginationMeta', () => {
    it('menghitung totalPages, hasNext, dan hasPrev secara akurat', () => {
      expect(buildPaginationMeta(55, 1, 20)).toEqual({
        page: 1,
        limit: 20,
        total: 55,
        totalPages: 3,
        hasNext: true,
        hasPrev: false,
      });

      expect(buildPaginationMeta(55, 2, 20)).toEqual({
        page: 2,
        limit: 20,
        total: 55,
        totalPages: 3,
        hasNext: true,
        hasPrev: true,
      });

      expect(buildPaginationMeta(55, 3, 20)).toEqual({
        page: 3,
        limit: 20,
        total: 55,
        totalPages: 3,
        hasNext: false,
        hasPrev: true,
      });
    });

    it('menangani dataset kosong (total = 0)', () => {
      expect(buildPaginationMeta(0, 1, 20)).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
      });
    });
  });

  describe('parseSort', () => {
    const allowed = ['name', 'trust_score', 'regency'] as const;

    it('menerima kolom whitelist dan arah asc/desc', () => {
      expect(
        parseSort(new URLSearchParams('sort=trust_score&order=desc'), allowed, 'name', 'asc')
      ).toEqual({ sortBy: 'trust_score', sortOrder: 'desc' });

      expect(
        parseSort(new URLSearchParams('sortBy=regency&sortOrder=ASC'), allowed, 'name', 'desc')
      ).toEqual({ sortBy: 'regency', sortOrder: 'asc' });
    });

    it('menolak kolom di luar whitelist / potensi SQL injection dan fallback ke default', () => {
      expect(
        parseSort(
          new URLSearchParams('sort=name;DROP TABLE users--&order=sideways'),
          allowed,
          'name',
          'asc'
        )
      ).toEqual({ sortBy: 'name', sortOrder: 'asc' });
    });
  });
});
