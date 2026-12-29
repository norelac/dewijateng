import { NextRequest, NextResponse } from 'next/server';
import { getApiSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/auth/me
 * Mengembalikan informasi pengguna yang sedang terautentikasi (via Bearer token atau cookie sesi).
 */
export async function GET(req: NextRequest) {
  const session = await getApiSession(req);
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        error: 'Sesi tidak ditemukan atau token tidak valid. Silakan masuk melalui POST /api/auth/login.',
      },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      user: session,
    },
  });
}
