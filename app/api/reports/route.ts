// ==============================================================================
// DEWI JATENG - Public REST API: /api/reports
// Open Government Data API untuk pelaporan aduan masyarakat
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import {
  createIncidentReport,
  listPublicReportsPaginated,
  type ReportSortField,
} from '@/lib/services/reportService';
import { buildPaginationMeta, parsePagination, parseSort } from '@/lib/apiQuery';

export const dynamic = 'force-dynamic';

const ALLOWED_REPORT_SORTS: readonly ReportSortField[] = [
  'created_at',
  'updated_at',
  'status',
  'category',
  'deadline_at',
];

/**
 * GET /api/reports
 * Mengambil daftar aduan publik (Open Data Format) dengan pagination, filtering, & sorting.
 * Query Params:
 * - Filtering: status, village_id, category, regency, search (atau q)
 * - Sorting: sort (created_at|updated_at|status|category|deadline_at), order (asc|desc)
 * - Pagination: page (default 1), limit (default 20, maks 100)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status')?.trim().toUpperCase() || undefined;
    const villageId = searchParams.get('village_id')?.trim() || undefined;
    const category = searchParams.get('category')?.trim().toUpperCase() || undefined;
    const regency = searchParams.get('regency')?.trim() || undefined;
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim() || undefined;

    const { page, limit } = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 100 });
    const { sortBy, sortOrder } = parseSort(
      searchParams,
      ALLOWED_REPORT_SORTS,
      'created_at',
      'desc'
    );

    const { items, total } = await listPublicReportsPaginated({
      status,
      villageId,
      category,
      regency,
      search,
      page,
      limit,
      sortBy,
      sortOrder,
    });

    const meta = buildPaginationMeta(total, page, limit);

    return NextResponse.json({
      success: true,
      count: items.length,
      meta,
      filters: {
        status: status ?? null,
        village_id: villageId ?? null,
        category: category ?? null,
        regency: regency ?? null,
        search: search ?? null,
      },
      sort: { sortBy, sortOrder },
      data: items,
    });
  } catch (error: any) {
    console.error('[API /api/reports GET error]:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Gagal mengambil data laporan aduan',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/reports
 * Menerima pengiriman laporan aduan masyarakat melalui REST API (Multipart Form Data)
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();

    const title = (formData.get('title') as string) || '';
    const category = (formData.get('category') as string) || 'FASILITAS_RUSAK';
    const description = (formData.get('description') as string) || '';
    const villageId = (formData.get('village_id') as string) || undefined;
    const rawLat = formData.get('latitude') as string;
    const rawLng = formData.get('longitude') as string;
    const isAnonymous = formData.get('is_anonymous') === 'true';
    const reporterPhone = (formData.get('reporter_phone') as string) || undefined;
    const photo = formData.get('photo') as File | null;

    let photoBuffer: Buffer | undefined;
    let photoName: string | undefined;

    if (photo && photo.size > 0 && typeof photo.arrayBuffer === 'function') {
      const arrayBuffer = await photo.arrayBuffer();
      photoBuffer = Buffer.from(arrayBuffer);
      photoName = photo.name;
    }

    const latitude = parseFloat(rawLat || '-6.9932');
    const longitude = parseFloat(rawLng || '110.4203');

    const result = await createIncidentReport({
      villageId,
      category,
      title,
      description,
      photoBuffer,
      photoName,
      latitude: isNaN(latitude) ? -6.9932 : latitude,
      longitude: isNaN(longitude) ? 110.4203 : longitude,
      isAnonymous,
      reporterPhone,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Laporan aduan berhasil didaftarkan ke sistem DEWI JATENG',
        data: {
          id: result.id,
          report_code: result.reportCode,
          status: result.status,
          village_id: result.villageId,
          tracking_url: result.trackingUrl,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[API /api/reports POST error]:', error);
    const isValidationError =
      error.message?.includes('minimal') ||
      error.message?.includes('valid') ||
      error.message?.includes('diizinkan') ||
      error.message?.includes('batas maksimum');

    return NextResponse.json(
      {
        success: false,
        error: isValidationError
          ? error.message
          : 'Gagal mendaftarkan laporan aduan',
      },
      { status: isValidationError ? 422 : 500 }
    );
  }
}
