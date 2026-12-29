import { describe, expect, it } from 'vitest';
import {
  extractBearerToken,
  generateTemporaryPassword,
  hashPassword,
  isValidEmail,
  parseSession,
  serializeSession,
  validateNewPassword,
  verifyPassword,
  type SessionUser,
} from '@/lib/auth';

const sampleUser: SessionUser = {
  id: 'e0000000-0000-0000-0000-000000000002',
  username: 'desa-candirejo',
  email: 'desa-candirejo@jatengprov.go.id',
  fullName: 'Pengelola Desa Wisata Candirejo',
  role: 'desa',
  villageId: 'a0000000-0000-0000-0000-000000000002',
  mustChangePassword: false,
};

describe('lib/auth', () => {
  describe('validateNewPassword', () => {
    it('menolak kata sandi kurang dari 12 karakter', () => {
      const res = validateNewPassword('Abc123!@#');
      expect(res.valid).toBe(false);
      expect(res.message).toContain('12 karakter');
    });

    it('menolak kata sandi tanpa huruf, angka, atau simbol', () => {
      expect(validateNewPassword('123456789012!').valid).toBe(false);
      expect(validateNewPassword('Abcdefghijkl!').valid).toBe(false);
      expect(validateNewPassword('Abcdefghij12').valid).toBe(false);
    });

    it('menerima kata sandi kuat >= 12 karakter lengkap dengan huruf, angka, dan simbol', () => {
      expect(validateNewPassword('DewiJateng2026!').valid).toBe(true);
    });
  });

  describe('isValidEmail', () => {
    it('memvalidasi format email yang benar dan menolak format tidak valid', () => {
      expect(isValidEmail('admin@jatengprov.go.id')).toBe(true);
      expect(isValidEmail('bukan-email')).toBe(false);
      expect(isValidEmail('tanpa@domain')).toBe(false);
      expect(isValidEmail('spasi @jatengprov.go.id')).toBe(false);
    });
  });

  describe('hashPassword & verifyPassword', () => {
    it('menghasilkan hash PBKDF2 SHA-512 ber-salt acak dan memverifikasi kata sandi', () => {
      const hash1 = hashPassword('RahasiaDesa2026!');
      const hash2 = hashPassword('RahasiaDesa2026!');

      expect(hash1).toMatch(/^pbkdf2\$10000\$[a-f0-9]+\$[a-f0-9]+$/);
      expect(hash1).not.toBe(hash2);
      expect(verifyPassword('RahasiaDesa2026!', hash1)).toBe(true);
      expect(verifyPassword('KataSandiSalah!', hash1)).toBe(false);
      expect(verifyPassword('RahasiaDesa2026!', 'format-rusak')).toBe(false);
    });
  });

  describe('serializeSession & parseSession', () => {
    it('menandatangani dan membaca kembali token sesi HMAC-SHA256 yang valid', () => {
      const token = serializeSession(sampleUser, 3600);
      const parsed = parseSession(token);
      expect(parsed).toEqual(sampleUser);
    });

    it('menolak token yang tanda tangannya dimodifikasi', () => {
      const token = serializeSession(sampleUser, 3600);
      const [payload, sig] = token.split('.');
      const tamperedSig = (sig[0] === 'a' ? 'b' : 'a') + sig.slice(1);
      expect(parseSession(`${payload}.${tamperedSig}`)).toBeNull();
    });

    it('menolak token yang sudah kedaluwarsa', () => {
      const expiredToken = serializeSession(sampleUser, -10);
      expect(parseSession(expiredToken)).toBeNull();
    });

    it('menolak token dengan format cacat', () => {
      expect(parseSession('')).toBeNull();
      expect(parseSession('tanpa-titik')).toBeNull();
    });
  });

  describe('extractBearerToken', () => {
    it('mengekstrak token dari header Authorization Bearer secara case-insensitive', () => {
      expect(extractBearerToken('Bearer abc.123')).toBe('abc.123');
      expect(extractBearerToken('bearer   xyz.456  ')).toBe('xyz.456');
    });

    it('mengembalikan null jika header bukan Bearer atau kosong', () => {
      expect(extractBearerToken(null)).toBeNull();
      expect(extractBearerToken('')).toBeNull();
      expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
      expect(extractBearerToken('Bearer   ')).toBeNull();
    });
  });

  describe('generateTemporaryPassword', () => {
    it('menghasilkan kata sandi acak sepanjang 12 karakter', () => {
      const pwd = generateTemporaryPassword();
      expect(pwd).toHaveLength(12);
    });
  });
});
