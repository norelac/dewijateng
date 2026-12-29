import { afterEach, describe, expect, it } from 'vitest';
import { hashReporterPhone } from '@/lib/services/cryptoHasher';
import { getSlaHours } from '@/lib/services/reportService';

describe('lib/services/cryptoHasher & SLA helper', () => {
  const originalSalt = process.env.REPORTER_HASH_SALT;

  afterEach(() => {
    if (originalSalt === undefined) {
      delete process.env.REPORTER_HASH_SALT;
    } else {
      process.env.REPORTER_HASH_SALT = originalSalt;
    }
  });

  it('menghasilkan SHA-256 hex 64 karakter deterministik setelah sanitasi nomor', () => {
    process.env.REPORTER_HASH_SALT = 'unit-test-salt';
    const h1 = hashReporterPhone('0812-3456-7890');
    const h2 = hashReporterPhone('0812 3456 7890');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toContain('0812');
  });

  it('mengembalikan string kosong untuk input kosong', () => {
    expect(hashReporterPhone('')).toBe('');
    expect(hashReporterPhone('   ')).toBe('');
  });

  it('menentukan tenggat SLA 24 jam untuk PUNGLI dan 168 jam untuk kategori lainnya', () => {
    expect(getSlaHours('PUNGLI')).toBe(24);
    expect(getSlaHours('FASILITAS_RUSAK')).toBe(168);
    expect(getSlaHours('BAHAYA_K3')).toBe(168);
    expect(getSlaHours('KEBERSIHAN')).toBe(168);
  });
});
