import { AppError } from '../middleware/error';

interface RowsResult {
  data: unknown[] | null;
  error: { message: string } | null;
}

/**
 * PostgREST caps a single response (1,000 rows by default). Every report or
 * aggregate that must be complete is read through this helper so a busy
 * business never gets a silently truncated export or KPI.
 *
 * Queries must be deterministically ordered by the caller.
 */
export async function fetchAllRows<T>(
  makeQuery: (from: number, to: number) => PromiseLike<RowsResult>,
  code: string,
  pageSize = 1000,
  maxPages = 50,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * pageSize;
    const { data, error } = await makeQuery(from, from + pageSize - 1);
    if (error) throw new AppError(500, code, error.message);
    const chunk = (data ?? []) as T[];
    rows.push(...chunk);
    if (chunk.length < pageSize) return rows;
  }
  return rows;
}

/** Exact count without downloading rows. */
export async function countRows(
  makeQuery: () => PromiseLike<{ count: number | null; error: { message: string } | null }>,
  code: string,
): Promise<number> {
  const { count, error } = await makeQuery();
  if (error) throw new AppError(500, code, error.message);
  return count ?? 0;
}
