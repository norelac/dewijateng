import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/logout
 * Menghapus cookie sesi `dewi_session`.
 */
export async function POST() {
  const res = NextResponse.json({
    success: true,
    message: 'Sesi berhasil diakhiri.',
  });
  res.cookies.delete('dewi_session');
  return res;
}
