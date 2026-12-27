import { ApiHttpError } from './app.ts';
import type { FirestoreClient, FirestoreQueryFilter } from './firestoreRest.ts';

export const ADMIN_DEFAULT_SCAN_CAP = 500;
export const ADMIN_PAGE_SIZE_MAX = 50;
export const ADMIN_PAGE_SIZE_DEFAULT = 20;

export interface BoundedScanResult {
  rows: Array<{ id: string; data: Record<string, unknown> }>;
  truncated: boolean;
}

/**
 * Reads up to `maxDocs` documents from a collection using deterministic `__name__ ASC`
 * cursor pagination with the caller's own Firebase ID token (never bypasses Firestore rules).
 */
export async function scanCollectionBounded(
  db: FirestoreClient,
  collectionId: string,
  idToken: string,
  options?: {
    filters?: FirestoreQueryFilter[];
    maxDocs?: number;
    pageSize?: number;
  },
): Promise<BoundedScanResult> {
  const maxDocs = Math.max(1, Math.min(options?.maxDocs ?? ADMIN_DEFAULT_SCAN_CAP, 1000));
  const pageSize = Math.max(1, Math.min(options?.pageSize ?? 200, 200));

  const rows: Array<{ id: string; data: Record<string, unknown> }> = [];
  let lastDocId: string | null = null;

  while (rows.length < maxDocs) {
    const remaining = maxDocs - rows.length;
    const fetchLimit = Math.min(pageSize, remaining + 1);
    const batch = await db.runQuery(
      {
        collectionId,
        filters: options?.filters,
        orderByField: '__name__',
        orderDirection: 'ASCENDING',
        startAfter: lastDocId !== null ? [lastDocId] : undefined,
        limit: fetchLimit,
      },
      idToken,
    );

    if (batch.length === 0) {
      return { rows, truncated: false };
    }

    let prevId: string | null = lastDocId;
    for (const row of batch) {
      if (prevId !== null && row.id <= prevId) {
        return { rows, truncated: true };
      }
      prevId = row.id;

      if (rows.length >= maxDocs) {
        return { rows, truncated: true };
      }
      rows.push(row);
    }

    if (batch.length < fetchLimit) {
      return { rows, truncated: false };
    }

    lastDocId = batch[batch.length - 1].id;
  }

  return { rows, truncated: true };
}

export interface DecodedAdminCursor {
  offset: number;
}

export function encodeAdminCursor(offset: number): string {
  const safeOffset = Math.max(0, Math.trunc(offset));
  return Buffer.from(JSON.stringify({ v: 1, o: safeOffset }), 'utf8').toString('base64url');
}

export function decodeAdminCursor(rawCursor: string | undefined): DecodedAdminCursor {
  if (!rawCursor) return { offset: 0 };
  if (rawCursor.length > 128 || !/^[A-Za-z0-9_-]+$/.test(rawCursor)) {
    throw new ApiHttpError(400, 'INVALID_CURSOR', 'Pagination cursor is malformed.');
  }
  try {
    const parsed = JSON.parse(Buffer.from(rawCursor, 'base64url').toString('utf8')) as {
      v?: unknown;
      o?: unknown;
    };
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.v !== 1 ||
      typeof parsed.o !== 'number' ||
      !Number.isInteger(parsed.o) ||
      parsed.o < 0 ||
      parsed.o > 10000
    ) {
      throw new Error('Invalid cursor shape');
    }
    return { offset: parsed.o };
  } catch {
    throw new ApiHttpError(400, 'INVALID_CURSOR', 'Pagination cursor is invalid.');
  }
}

export function paginateAdminItems<T>(
  items: T[],
  cursorRaw: string | undefined,
  limit: number,
): { page: T[]; nextCursor: string | null; totalMatched: number } {
  const { offset } = decodeAdminCursor(cursorRaw);
  const totalMatched = items.length;
  if (offset >= totalMatched && offset > 0) {
    throw new ApiHttpError(400, 'INVALID_CURSOR', 'Pagination cursor exceeds result set.');
  }
  const page = items.slice(offset, offset + limit);
  const nextOffset = offset + page.length;
  const nextCursor = nextOffset < totalMatched ? encodeAdminCursor(nextOffset) : null;
  return { page, nextCursor, totalMatched };
}

export function assertValidDateParam(raw: string | undefined, name: string): number | null {
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new ApiHttpError(
      400,
      'INVALID_DATE_FILTER',
      `Filter "${name}" must use YYYY-MM-DD format.`,
    );
  }
  const ms = Date.parse(`${raw}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) {
    throw new ApiHttpError(400, 'INVALID_DATE_FILTER', `Filter "${name}" is not a valid date.`);
  }
  return ms;
}

export function assertValidAdminUidParam(rawUid: string): string {
  const uid = String(rawUid || '').trim();
  if (!uid || uid.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(uid)) {
    throw new ApiHttpError(400, 'INVALID_USER_ID', 'Invalid user identifier.');
  }
  return uid;
}
