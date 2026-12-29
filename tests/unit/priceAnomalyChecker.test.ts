import { describe, expect, it } from 'vitest';
import { evaluatePriceDeviation } from '@/lib/services/priceAnomalyChecker';

describe('lib/services/priceAnomalyChecker (evaluatePriceDeviation)', () => {
  it('menyatakan harga di bawah atau sama dengan SSH sebagai wajar (bukan anomali)', () => {
    const res = evaluatePriceDeviation(70_000, 72_000, 'Semen PC Portland', 'Sak');
    expect(res.isAnomaly).toBe(false);
    expect(res.deviationPct).toBeCloseTo(-2.78, 2);
    expect(res.standardPrice).toBe(72_000);
  });

  it('menyatakan deviasi tepat +40% masih dalam batas toleransi wajar', () => {
    const res = evaluatePriceDeviation(140_000, 100_000, 'Pipa Besi', 'Batang');
    expect(res.isAnomaly).toBe(false);
    expect(res.deviationPct).toBe(40);
  });

  it('menandai deviasi di atas +40% sebagai anomali mark-up', () => {
    const res = evaluatePriceDeviation(360_000, 240_000, 'Papan Rambu K3', 'Unit');
    expect(res.isAnomaly).toBe(true);
    expect(res.deviationPct).toBe(50);
    expect(res.note).toContain('+50%');
  });

  it('menangani standar harga <= 0 secara aman tanpa pembagian nol', () => {
    const res = evaluatePriceDeviation(100_000, 0);
    expect(res.isAnomaly).toBe(false);
    expect(res.standardPrice).toBeNull();
  });
});
