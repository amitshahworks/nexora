/**
 * Shared pagination helpers.
 *
 * Services should use this helper instead of manually calculating pagination
 * values so pagination behavior stays consistent across the API.
 */

import { PaginationMeta } from "../types/pagination";

interface PaginationQuery {
  page?: string;
  limit?: string;
}

export function getPagination(query: PaginationQuery) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    skip,
  };
}

export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number
): PaginationMeta {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}