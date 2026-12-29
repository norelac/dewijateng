import { NextRequest, NextResponse } from 'next/server';
import {
  isSecureCookie,
  serializeSession,
  SESSION_TTL_REMEMBER_SECONDS,
  SESSION_TTL_SECONDS,
} from '@/lib/auth';
import { authenticateUserCredentials } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/login
 * Autentikasi REST API menggunakan username/email + password.
 * Mengembalikan Bearer token sekaligus menyetel cookie HttpOnly `dewi_session`.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          success: false,
          error: 'Payload JSON tidak valid. Kirim { "identifier": "...", "password": "..." }',
        },
        { status: 400 }
      );
    }

    const identifier = String(
      body.identifier || body.username || body.email || ''
    ).trim();
    const password = String(body.password || '');
    const remember = Boolean(body.remember);

    const authResult = await authenticateUserCredentials(identifier, password);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json(
        { success: false, error: authResult.message || 'Autentikasi gagal.' },
        { status: authResult.statusCode }
      );
    }

    const ttlSeconds = remember ? SESSION_TTL_REMEMBER_SECONDS : SESSION_TTL_SECONDS;
    const token = serializeSession(authResult.user, ttlSeconds);

    const res = NextResponse.json(
      {
        success: true,
        message: 'Autentikasi berhasil.',
        data: {
          token,
          token_type: 'Bearer',
          expires_in: ttlSeconds,
          user: authResult.user,
        },
      },
      { status: 200 }
    );

    res.cookies.set('dewi_session', token, {
      httpOnly: true,
      secure: isSecureCookie(),
      sameSite: 'lax',
      path: '/',
      maxAge: ttlSeconds,
    });

    return res;
  } catch (error: any) {
    console.error('[API POST /api/auth/login error]:', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan saat memproses autentikasi.' },
      { status: 500 }
    );
  }
}
