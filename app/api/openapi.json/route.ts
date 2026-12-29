import { NextRequest, NextResponse } from 'next/server';
import { buildOpenApiSpec } from '@/lib/openapi';

export const dynamic = 'force-dynamic';

/**
 * GET /api/openapi.json
 * Menyajikan spesifikasi OpenAPI 3.0.3 untuk Swagger UI & integrasi klien API.
 */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const spec = buildOpenApiSpec(origin);

  return NextResponse.json(spec, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
