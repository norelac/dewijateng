import { describe, expect, it, vi } from 'vitest';

const mockParse = vi.fn();

vi.mock('exifr', () => ({
  default: {
    parse: (...args: any[]) => mockParse(...args),
  },
}));

import { validatePhotoExif } from '@/lib/services/exifValidator';

describe('lib/services/exifValidator', () => {
  const reportDate = new Date('2026-06-10T08:00:00Z');

  it('memverifikasi foto jika EXIF DateTimeOriginal diambil setelah laporan dibuat', async () => {
    mockParse.mockResolvedValueOnce({
      DateTimeOriginal: new Date('2026-06-11T09:30:00Z'),
    });

    const res = await validatePhotoExif(Buffer.from('fake-img'), reportDate);
    expect(res.verified).toBe(true);
    expect(res.error).toBeUndefined();
    expect(res.photoDate).toBeInstanceOf(Date);
  });

  it('menolak foto jika EXIF terdeteksi diambil sebelum laporan dibuat (indikasi foto arsip)', async () => {
    mockParse.mockResolvedValueOnce({
      DateTimeOriginal: new Date('2026-05-01T10:00:00Z'),
    });

    const res = await validatePhotoExif(Buffer.from('old-img'), reportDate);
    expect(res.verified).toBe(false);
    expect(res.error).toContain('sebelum laporan aduan dibuat');
  });

  it('melakukan soft verification jika metadata EXIF tidak tersedia', async () => {
    mockParse.mockResolvedValueOnce(null);

    const res = await validatePhotoExif(Buffer.from('stripped-img'), reportDate);
    expect(res.verified).toBe(false);
    expect(res.photoDate).toBeNull();
    expect(res.error).toBeUndefined();
  });
});
