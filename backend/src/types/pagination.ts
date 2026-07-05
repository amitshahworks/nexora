/**
 * Shared pagination response contracts.
 *
 * These types keep paginated API responses consistent across modules.
 */

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}