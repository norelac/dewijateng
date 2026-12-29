// ==============================================================================
// DEWI JATENG - Helper Query REST API (Pagination, Filtering, & Dynamic Sorting)
// Memastikan sanitasi parameter dan whitelist kolom untuk mencegah SQL Injection.
// ==============================================================================

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export type SortOrder = 'asc' | 'desc';

export interface SortParams<T extends string> {
  sortBy: T;
  sortOrder: SortOrder;
}

/** Parse query parameter `page` dan `limit` dengan batas aman. */
export function parsePagination(
  searchParams: URLSearchParams,
  options?: { defaultLimit?: number; maxLimit?: number }
): PaginationParams {
  const defaultLimit = options?.defaultLimit ?? 20;
  const maxLimit = options?.maxLimit ?? 100;

  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawLimit = parseInt(searchParams.get('limit') || String(defaultLimit), 10);
  const safeLimit = Number.isFinite(rawLimit) ? rawLimit : defaultLimit;
  const limit = Math.min(Math.max(1, safeLimit), maxLimit);

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

/** Membentuk objek metadata pagination standar untuk respons REST API. */
export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number
): PaginationMeta {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const safeLimit = Math.max(1, Math.floor(limit));
  const safePage = Math.max(1, Math.floor(page));
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeLimit);

  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1 && totalPages > 0,
  };
}

/**
 * Parse parameter sorting dengan whitelist ketat.
 * Mendukung alias `sort` / `sort_by` / `sortBy` serta `order` / `sort_order` / `sortOrder`.
 */
export function parseSort<T extends string>(
  searchParams: URLSearchParams,
  allowedFields: readonly T[],
  defaultField: T,
  defaultOrder: SortOrder = 'asc'
): SortParams<T> {
  const rawSort = (
    searchParams.get('sort') ||
    searchParams.get('sort_by') ||
    searchParams.get('sortBy') ||
    ''
  )
    .trim()
    .toLowerCase();

  const sortBy = (allowedFields as readonly string[]).includes(rawSort)
    ? (rawSort as T)
    : defaultField;

  const rawOrder = (
    searchParams.get('order') ||
    searchParams.get('sort_order') ||
    searchParams.get('sortOrder') ||
    ''
  )
    .trim()
    .toLowerCase();

  const sortOrder: SortOrder =
    rawOrder === 'asc' || rawOrder === 'desc' ? rawOrder : defaultOrder;

  return { sortBy, sortOrder };
}
