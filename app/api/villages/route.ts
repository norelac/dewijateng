import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { buildPaginationMeta, parsePagination, parseSort } from '@/lib/apiQuery';

export const dynamic = 'force-dynamic';

const ALLOWED_VILLAGE_SORTS = ['name', 'trust_score', 'regency', 'category', 'created_at'] as const;
type VillageSortField = (typeof ALLOWED_VILLAGE_SORTS)[number];

const VILLAGE_SORT_SQL: Record<VillageSortField, string> = {
  name: 'name',
  trust_score: 'trust_score',
  regency: 'regency',
  category: 'category',
  created_at: 'created_at',
};

const VALID_CATEGORIES = new Set(['RINTISAN', 'BERKEMBANG', 'MAJU', 'MANDIRI']);

/**
 * GET /api/villages
 * Mengambil daftar desa wisata di Jawa Tengah dengan dukungan lengkap:
 * - Filtering: regency, category, search (atau q), min_score, lat & lng (PostGIS)
 * - Sorting: sort (name|trust_score|regency|category|created_at), order (asc|desc)
 * - Pagination: page (default 1), limit (default 20, maks 2000)
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const regency = searchParams.get('regency')?.trim() || undefined;
  const rawCategory = searchParams.get('category')?.trim().toUpperCase() || undefined;
  const category = rawCategory && VALID_CATEGORIES.has(rawCategory) ? rawCategory : undefined;
  const search = (searchParams.get('search') || searchParams.get('q') || '').trim() || undefined;
  const rawMinScore = searchParams.get('min_score');
  const minScore =
    rawMinScore !== null && rawMinScore !== '' && !isNaN(Number(rawMinScore))
      ? Number(rawMinScore)
      : undefined;

  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  const latitude = lat ? parseFloat(lat) : NaN;
  const longitude = lng ? parseFloat(lng) : NaN;
  const hasCoords = !isNaN(latitude) && !isNaN(longitude);

  const hasExplicitSort = Boolean(
    searchParams.get('sort') || searchParams.get('sort_by') || searchParams.get('sortBy')
  );
  const { page, limit, offset } = parsePagination(searchParams, {
    defaultLimit: 20,
    maxLimit: 2000,
  });
  const { sortBy, sortOrder } = parseSort(
    searchParams,
    ALLOWED_VILLAGE_SORTS,
    'name',
    'asc'
  );

  try {
    const conditions: string[] = [];
    const filterParams: any[] = [];

    if (regency) {
      filterParams.push(`%${regency}%`);
      conditions.push(`regency ILIKE $${filterParams.length}`);
    }

    if (category) {
      filterParams.push(category);
      conditions.push(`category = $${filterParams.length}`);
    }

    if (search) {
      filterParams.push(`%${search}%`);
      conditions.push(
        `(name ILIKE $${filterParams.length} OR regency ILIKE $${filterParams.length} OR district ILIKE $${filterParams.length})`
      );
    }

    if (minScore !== undefined) {
      filterParams.push(minScore);
      conditions.push(`trust_score >= $${filterParams.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.length > 0 ? conditions.join(' AND ') : '1=1'}` : '';

    // 1. Hitung total baris sesuai filter untuk metadata pagination
    const countRes = await query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM tourist_villages ${whereClause}`,
      filterParams
    );
    const total = parseInt(countRes.rows[0]?.total || '0', 10);

    // 2. Bangun query data (dengan kalkulasi jarak PostGIS bila koordinat diberikan)
    const dataParams = [...filterParams];
    let selectDistance = '';
    let orderClause = `ORDER BY ${VILLAGE_SORT_SQL[sortBy]} ${sortOrder.toUpperCase()}, name ASC`;

    if (hasCoords) {
      dataParams.push(longitude, latitude);
      const lngIdx = dataParams.length - 1;
      const latIdx = dataParams.length;
      selectDistance = `, ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326)::geography) / 1000.0 AS distance_km`;
      if (!hasExplicitSort) {
        orderClause = `ORDER BY geom <-> ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326) ASC`;
      }
    }

    dataParams.push(limit, offset);
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const sqlText = `
      SELECT id, slug, name, regency, district, latitude, longitude,
             category, pokdarwis_name, contact_phone, trust_score${selectDistance}
      FROM tourist_villages
      ${whereClause}
      ${orderClause}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `;

    const result = await query(sqlText, dataParams);
    const meta = buildPaginationMeta(total, page, limit);

    return NextResponse.json({
      success: true,
      count: result.rows.length,
      meta,
      filters: {
        regency: regency ?? null,
        category: category ?? null,
        search: search ?? null,
        min_score: minScore ?? null,
      },
      sort: {
        sortBy: hasCoords && !hasExplicitSort ? 'distance_km' : sortBy,
        sortOrder: hasCoords && !hasExplicitSort ? 'asc' : sortOrder,
      },
      data: result.rows,
    });
  } catch (error: any) {
    console.error('[API /api/villages error]:', error?.message);

    // Fallback data riil 867 desa wisata jika DB offline (mendukung filter, sort, & pagination)
    try {
      const fs = await import('fs');
      const path = await import('path');
      const filePath = path.join(process.cwd(), 'data', 'master-desa-867.json');

      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        let list: any[] = JSON.parse(raw);

        if (regency) {
          const r = regency.toLowerCase();
          list = list.filter((v) => v.regency && String(v.regency).toLowerCase().includes(r));
        }
        if (category) {
          list = list.filter((v) => String(v.category || '').toUpperCase() === category);
        }
        if (search) {
          const q = search.toLowerCase();
          list = list.filter(
            (v) =>
              String(v.name || '').toLowerCase().includes(q) ||
              String(v.regency || '').toLowerCase().includes(q) ||
              String(v.district || '').toLowerCase().includes(q)
          );
        }
        if (minScore !== undefined) {
          list = list.filter((v) => Number(v.trust_score || 0) >= minScore);
        }

        const dir = sortOrder === 'desc' ? -1 : 1;
        list.sort((a, b) => {
          if (sortBy === 'trust_score') {
            return (Number(a.trust_score || 0) - Number(b.trust_score || 0)) * dir;
          }
          const av = String(a[sortBy] || '');
          const bv = String(b[sortBy] || '');
          return av.localeCompare(bv) * dir;
        });

        const total = list.length;
        const data = list.slice(offset, offset + limit);
        const meta = buildPaginationMeta(total, page, limit);

        return NextResponse.json({
          success: true,
          count: data.length,
          meta,
          filters: {
            regency: regency ?? null,
            category: category ?? null,
            search: search ?? null,
            min_score: minScore ?? null,
          },
          sort: { sortBy, sortOrder },
          data,
        });
      }
    } catch (fallbackErr) {
      console.error('[API Fallback Error]:', fallbackErr);
    }

    return NextResponse.json(
      { success: false, error: 'Gagal mengambil data desa wisata' },
      { status: 500 }
    );
  }
}
