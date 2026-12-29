import { describe, expect, it, vi } from 'vitest';

const mockQuery = vi.fn();

vi.mock('@/lib/db', () => ({
  db: {},
  query: (...args: any[]) => mockQuery(...args),
}));

import {
  calculateVillageTrustScore,
  classifyTrustStatus,
} from '@/lib/services/trustScoreCalculator';

describe('lib/services/trustScoreCalculator', () => {
  describe('classifyTrustStatus', () => {
    it('mengklasifikasikan GREEN (>=80), YELLOW (60-79.99), dan RED (<60)', () => {
      expect(classifyTrustStatus(95)).toBe('GREEN');
      expect(classifyTrustStatus(80)).toBe('GREEN');
      expect(classifyTrustStatus(79.99)).toBe('YELLOW');
      expect(classifyTrustStatus(60)).toBe('YELLOW');
      expect(classifyTrustStatus(59.99)).toBe('RED');
      expect(classifyTrustStatus(0)).toBe('RED');
    });
  });

  describe('calculateVillageTrustScore', () => {
    it('menghitung formula transparan 50/50 tanpa penalti anomali', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ total_grants: '2', verified_grants: '2' }] })
        .mockResolvedValueOnce({ rows: [{ total_expenses: '5', anomaly_expenses: '0' }] })
        .mockResolvedValueOnce({ rows: [{ total_reports: '4', resolved_reports: '3' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await calculateVillageTrustScore('village-1');
      // S_LPJ = 100, S_Aduan = 75 -> Trust Score = 0.5*100 + 0.5*75 = 87.5
      expect(result).toEqual({
        villageId: 'village-1',
        sLpj: 100,
        sAduan: 75,
        trustScore: 87.5,
        status: 'GREEN',
      });
    });

    it('menerapkan penalti anomali harga proporsional hingga 35 poin pada S_LPJ', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ total_grants: '1', verified_grants: '1' }] })
        .mockResolvedValueOnce({ rows: [{ total_expenses: '2', anomaly_expenses: '1' }] })
        .mockResolvedValueOnce({ rows: [{ total_reports: '0', resolved_reports: '0' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await calculateVillageTrustScore('village-2');
      // S_LPJ = 100 - (0.5 * 35) = 82.5; S_Aduan default = 80 -> 0.5*82.5 + 0.5*80 = 81.25
      expect(result.sLpj).toBe(82.5);
      expect(result.sAduan).toBe(80);
      expect(result.trustScore).toBe(81.25);
      expect(result.status).toBe('GREEN');
    });

    it('menggunakan nilai default 80 untuk desa tanpa bantuan dan tanpa aduan', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ total_grants: '0', verified_grants: '0' }] })
        .mockResolvedValueOnce({ rows: [{ total_reports: '0', resolved_reports: '0' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await calculateVillageTrustScore('village-3');
      expect(result.trustScore).toBe(80);
      expect(result.status).toBe('GREEN');
    });
  });
});
