import crypto from 'node:crypto';
import { ApiHttpError } from './app.ts';
import {
  FIRESTORE_MAX_COMMIT_WRITES,
  type FirestoreClient,
  type FirestoreCommitWrite,
  type FirestoreQueryFilter,
} from './firestoreRest.ts';

export const DEFAULT_SUSPENSION_PAGE_SIZE = 200;
export const DEFAULT_SUSPENSION_CHUNK_SIZE = 200;
export const MAX_SAFE_SUSPENSION_CHUNK_SIZE = 400; // Strictly below Firestore's 500-write hard limit
export const DEFAULT_SUSPENSION_MAX_RETRIES = 2;
export const DEFAULT_SUSPENSION_RETRY_BASE_DELAY_MS = 50;
export const DEFAULT_MAX_PAGINATION_PAGES = 500;

export interface PaginatedQueryOptions {
  collectionId: string;
  filters?: FirestoreQueryFilter[];
  pageSize?: number;
  maxPages?: number;
}

export interface PaginatedRow {
  id: string;
  data: Record<string, unknown>;
}

/**
 * Queries all documents in a collection matching optional filters using deterministic
 * `__name__ ASC` cursor pagination (`startAfter`). Avoids silent truncation caused by
 * fixed Firestore query limits and guards against stalled cursors or runaway loops.
 */
export async function queryAllDocsPaginated(
  db: FirestoreClient,
  options: PaginatedQueryOptions,
  idToken?: string,
): Promise<{ rows: PaginatedRow[]; pagesFetched: number }> {
  const pageSize = Math.min(
    Math.max(1, Math.floor(options.pageSize ?? DEFAULT_SUSPENSION_PAGE_SIZE)),
    FIRESTORE_MAX_COMMIT_WRITES,
  );
  const maxPages = Math.max(1, Math.floor(options.maxPages ?? DEFAULT_MAX_PAGINATION_PAGES));

  const rows: PaginatedRow[] = [];
  let lastDocId: string | null = null;
  let pagesFetched = 0;

  for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
    const batch = await db.runQuery(
      {
        collectionId: options.collectionId,
        filters: options.filters,
        orderByField: '__name__',
        orderDirection: 'ASCENDING',
        startAfter: lastDocId !== null ? [lastDocId] : undefined,
        limit: pageSize,
      },
      idToken,
    );
    pagesFetched += 1;

    if (batch.length === 0) {
      return { rows, pagesFetched };
    }

    let prevIdInWalk: string | null = lastDocId;
    for (const row of batch) {
      if (prevIdInWalk !== null && row.id <= prevIdInWalk) {
        const isStalled = row.id === prevIdInWalk;
        throw new ApiHttpError(
          500,
          isStalled ? 'PAGINATION_CURSOR_STALLED' : 'PAGINATION_CURSOR_OUT_OF_ORDER',
          isStalled
            ? `Pagination cursor stalled on collection "${options.collectionId}" at document "${row.id}".`
            : `Non-monotonic pagination cursor on collection "${options.collectionId}": received "${row.id}" after "${prevIdInWalk}".`,
        );
      }
      prevIdInWalk = row.id;
      rows.push(row);
    }

    lastDocId = prevIdInWalk;

    if (batch.length < pageSize) {
      return { rows, pagesFetched };
    }
  }

  throw new ApiHttpError(
    500,
    'PAGINATION_PAGE_LIMIT_EXCEEDED',
    `Exceeded maximum pagination limit (${maxPages} pages x ${pageSize}) for collection "${options.collectionId}".`,
  );
}

/**
 * Loads all currently suspended supplier IDs from the lightweight non-PII
 * `suspendedSuppliers` operational barrier collection.
 */
export async function loadSuspendedSupplierIds(
  db: FirestoreClient,
  idToken?: string,
): Promise<Set<string>> {
  const { rows } = await queryAllDocsPaginated(
    db,
    {
      collectionId: 'suspendedSuppliers',
      filters: [{ field: 'suspended', op: 'EQUAL', value: true }],
      pageSize: 200,
    },
    idToken,
  );
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.data.suspended === true) {
      ids.add(row.id);
    }
  }
  return ids;
}

export function isRetryableFirestoreError(err: unknown): boolean {
  if (err instanceof ApiHttpError) {
    if (
      err.statusCode === 429 ||
      err.statusCode === 502 ||
      err.statusCode === 503 ||
      err.statusCode === 504 ||
      err.code === 'FIRESTORE_RATE_LIMITED' ||
      err.code === 'FIRESTORE_UNAVAILABLE'
    ) {
      return true;
    }
    return false;
  }
  if (err instanceof TypeError) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toUpperCase() : '';
  return (
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('FETCH FAILED')
  );
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeIdPart(value: string, maxLen: number): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned || 'x';
}

function buildOperationId(supplierId: string, nowMs: number): string {
  const shortSup = sanitizeIdPart(supplierId, 12);
  const rand = crypto.randomBytes(4).toString('hex');
  return `supop_${nowMs}_${shortSup}_${rand}`;
}

function isAlreadyExistsError(err: unknown): boolean {
  if (err instanceof ApiHttpError && err.statusCode === 409) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toUpperCase() : '';
  return msg.includes('ALREADY_EXISTS') || msg.includes('ALREADY EXISTS');
}

const supplierLocks = new Map<string, Promise<unknown>>();

async function withSupplierSuspensionLock<T>(supplierId: string, fn: () => Promise<T>): Promise<T> {
  const previous = supplierLocks.get(supplierId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(
    () => gate,
    () => gate,
  );
  supplierLocks.set(supplierId, chained);

  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (supplierLocks.get(supplierId) === chained) {
      supplierLocks.delete(supplierId);
    }
  }
}

export interface SupplierSuspensionParams {
  db: FirestoreClient;
  supplierId: string;
  actorUid: string;
  actorEmail: string;
  idToken?: string;
  reasonText: string;
  nowMs?: number;
  pageSize?: number;
  chunkSize?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  maxPages?: number;
}

export interface SupplierSuspensionResult {
  complete: boolean;
  barrierActive: boolean;
  supplierStatus: 'suspended';
  operationId: string;
  resumed: boolean;
  alreadySuspended: boolean;
  alreadyComplete: boolean;
  auditLogSkipped: boolean;
  totalProducts: number;
  alreadyDraftCount: number;
  otherStatusCount: number;
  deactivatedProductCount: number;
  cumulativeDeactivatedCount: number;
  remainingActiveCount: number | null;
  affectedProductIds: string[];
  pagesScanned: number;
  verificationPagesScanned: number;
  commitCount: number;
  commitSizes: number[];
  maxCommitSize: number;
  retryAttempts: number;
  failedChunkIndex: number | null;
  failureReason: string | null;
}

/**
 * Executes a safe, paginated, chunked, resumable supplier suspension cascade:
 * 1. Immediately writes the suspension barrier (`suppliers/{id}.approvalStatus = 'suspended'`
 *    and non-PII `suspendedSuppliers/{id}`) BEFORE deactivating products.
 * 2. Scans every product belonging to the supplier using cursor pagination (`__name__ ASC`).
 * 3. Deactivates active listings to `draft` in bounded chunks strictly under Firestore's
 *    500-write commit limit, retrying transient failures with bounded backoff.
 * 4. Re-scans all supplier products after deactivation and ONLY reports `complete: true`
 *    when zero active products remain.
 */
export async function executeSupplierSuspensionCascade(
  params: SupplierSuspensionParams,
): Promise<SupplierSuspensionResult> {
  const {
    db,
    supplierId,
    actorUid,
    actorEmail,
    idToken,
    reasonText,
    nowMs = Date.now(),
    pageSize = DEFAULT_SUSPENSION_PAGE_SIZE,
    maxRetries = DEFAULT_SUSPENSION_MAX_RETRIES,
    retryBaseDelayMs = DEFAULT_SUSPENSION_RETRY_BASE_DELAY_MS,
    maxPages = DEFAULT_MAX_PAGINATION_PAGES,
  } = params;

  const requestedChunkSize = params.chunkSize ?? DEFAULT_SUSPENSION_CHUNK_SIZE;
  const maxWritesPerCommit = Math.min(
    Math.max(1, Math.floor(requestedChunkSize)),
    MAX_SAFE_SUSPENSION_CHUNK_SIZE,
  );
  // Reserve 1 slot inside each deactivation commit to atomically persist barrier progress
  // so every single commit remains <= maxWritesPerCommit and strictly < 500.
  const pairProgressInChunk = maxWritesPerCommit >= 2;
  const productWritesPerChunk = pairProgressInChunk ? maxWritesPerCommit - 1 : 1;

  return withSupplierSuspensionLock(supplierId, async () => {
    const commitSizes: number[] = [];
    let retryAttempts = 0;

    const commitTracked = async (
      writes: FirestoreCommitWrite[],
      allowRetry: boolean,
    ): Promise<void> => {
      if (writes.length === 0) return;
      if (writes.length > FIRESTORE_MAX_COMMIT_WRITES) {
        throw new ApiHttpError(
          400,
          'FIRESTORE_BATCH_LIMIT_EXCEEDED',
          `Refusing to commit ${writes.length} writes (limit is ${FIRESTORE_MAX_COMMIT_WRITES}).`,
        );
      }
      const attempts = allowRetry ? Math.max(0, maxRetries) + 1 : 1;
      for (let attempt = 1; attempt <= attempts; attempt += 1) {
        try {
          await db.commitWrites(writes, idToken);
          commitSizes.push(writes.length);
          return;
        } catch (err) {
          if (attempt >= attempts || !isRetryableFirestoreError(err)) {
            throw err;
          }
          retryAttempts += 1;
          await sleep(retryBaseDelayMs * Math.pow(2, attempt - 1));
        }
      }
    };

    const [supplierDoc, existingBarrier] = await Promise.all([
      db.getDoc(`suppliers/${supplierId}`, idToken),
      db.getDoc(`suspendedSuppliers/${supplierId}`, idToken),
    ]);
    if (!supplierDoc) {
      throw new ApiHttpError(404, 'SUPPLIER_NOT_FOUND', 'Supplier record not found.');
    }

    const alreadySuspended = supplierDoc.approvalStatus === 'suspended';
    const hasCompleteBarrier =
      alreadySuspended &&
      existingBarrier !== null &&
      existingBarrier.suspended === true &&
      existingBarrier.deactivationComplete === true &&
      typeof existingBarrier.operationId === 'string' &&
      existingBarrier.operationId.length > 0;

    // If a completed suspension is requested again, run a fresh read-only verification
    // scan first. Only short-circuit (and avoid duplicate audit logs) when 0 active
    // products actually remain; otherwise fall through to deactivate them.
    if (hasCompleteBarrier) {
      const { rows: verifyRows, pagesFetched: verifyPages } = await queryAllDocsPaginated(
        db,
        {
          collectionId: 'products',
          filters: [{ field: 'supplierId', op: 'EQUAL', value: supplierId }],
          pageSize,
          maxPages,
        },
        idToken,
      );
      let activeRemaining = 0;
      let alreadyDraftCount = 0;
      let otherStatusCount = 0;
      for (const row of verifyRows) {
        const status = String(row.data.status ?? '');
        if (status === 'active') activeRemaining += 1;
        else if (status === 'draft') alreadyDraftCount += 1;
        else otherStatusCount += 1;
      }
      if (activeRemaining === 0) {
        return {
          complete: true,
          barrierActive: true,
          supplierStatus: 'suspended',
          operationId: String(existingBarrier.operationId),
          resumed: false,
          alreadySuspended: true,
          alreadyComplete: true,
          auditLogSkipped: true,
          totalProducts: verifyRows.length,
          alreadyDraftCount,
          otherStatusCount,
          deactivatedProductCount: 0,
          cumulativeDeactivatedCount: Math.max(0, Number(existingBarrier.deactivatedProducts ?? 0)),
          remainingActiveCount: 0,
          affectedProductIds: [],
          pagesScanned: verifyPages,
          verificationPagesScanned: verifyPages,
          commitCount: 0,
          commitSizes: [],
          maxCommitSize: 0,
          retryAttempts: 0,
          failedChunkIndex: null,
          failureReason: null,
        };
      }
    }

    const hasIncompleteBarrier =
      existingBarrier !== null &&
      existingBarrier.suspended === true &&
      existingBarrier.deactivationComplete === false &&
      typeof existingBarrier.operationId === 'string' &&
      existingBarrier.operationId.length > 0;

    const resumed = hasIncompleteBarrier;
    const operationId = hasIncompleteBarrier
      ? String(existingBarrier.operationId)
      : buildOperationId(supplierId, nowMs);
    const priorDeactivated = hasIncompleteBarrier
      ? Math.max(0, Number(existingBarrier.deactivatedProducts ?? 0))
      : 0;

    // -----------------------------------------------------------------------
    // STEP 1: SAFETY BARRIER (committed FIRST before touching any products)
    // -----------------------------------------------------------------------
    const supplierUpdateData = {
      approvalStatus: 'suspended',
      reviewedByAdminUid: actorUid,
      reviewNotes: reasonText,
    };

    const barrierData = {
      supplierId,
      suspended: true,
      deactivationComplete: false,
      totalProducts: hasIncompleteBarrier ? Math.max(0, Number(existingBarrier.totalProducts ?? 0)) : 0,
      deactivatedProducts: priorDeactivated,
      remainingActiveProducts: hasIncompleteBarrier
        ? Math.max(0, Number(existingBarrier.remainingActiveProducts ?? 0))
        : 0,
      operationId,
    };

    const barrierWrite: FirestoreCommitWrite = existingBarrier
      ? {
          type: 'update',
          docPath: `suspendedSuppliers/${supplierId}`,
          data: barrierData,
          updateFields: Object.keys(barrierData),
          serverTimestamps: ['updatedAt'],
        }
      : {
          type: 'create',
          docPath: `suspendedSuppliers/${supplierId}`,
          data: barrierData,
          serverTimestamps: ['createdAt', 'updatedAt'],
        };

    const step1Writes: FirestoreCommitWrite[] = [
      {
        type: 'update',
        docPath: `suppliers/${supplierId}`,
        data: supplierUpdateData,
        updateFields: Object.keys(supplierUpdateData),
        serverTimestamps: ['updatedAt'],
      },
      barrierWrite,
    ];

    const initLogId = `log_si_${operationId}`;
    let includeInitLog = !resumed;
    if (includeInitLog) {
      step1Writes.push({
        type: 'create',
        docPath: `auditLogs/${initLogId}`,
        data: {
          logId: initLogId,
          actorUid,
          action: 'admin_supplier_suspension_initiated',
          resourceType: 'supplier',
          resourceId: supplierId,
          environment: 'sandbox',
          summary: `Suspension barrier activated for supplier ${supplierId} (${operationId}). Reason: ${reasonText}`.slice(
            0,
            500,
          ),
        },
        serverTimestamps: ['createdAt', 'updatedAt'],
      });
    }

    try {
      await commitTracked(step1Writes, true);
    } catch (err) {
      if (includeInitLog && isAlreadyExistsError(err)) {
        // Another worker already recorded the initiation log for this operationId;
        // ensure barrier + supplier state are written cleanly without duplicating the log.
        includeInitLog = false;
        await commitTracked(step1Writes.slice(0, 2), true);
      } else {
        throw err;
      }
    }

    // -----------------------------------------------------------------------
    // STEP 2: PAGINATED DISCOVERY & CHUNKED DEACTIVATION
    // -----------------------------------------------------------------------
    const { rows: allProducts, pagesFetched: pagesScanned } = await queryAllDocsPaginated(
      db,
      {
        collectionId: 'products',
        filters: [{ field: 'supplierId', op: 'EQUAL', value: supplierId }],
        pageSize,
        maxPages,
      },
      idToken,
    );

    const activeProducts: PaginatedRow[] = [];
    let alreadyDraftCount = 0;
    let otherStatusCount = 0;
    for (const row of allProducts) {
      const status = String(row.data.status ?? '');
      if (status === 'active') {
        activeProducts.push(row);
      } else if (status === 'draft') {
        alreadyDraftCount += 1;
      } else {
        otherStatusCount += 1;
      }
    }

    const totalProducts = allProducts.length;
    const affectedProductIds: string[] = [];
    let cumulativeDeactivatedCount = priorDeactivated;
    let failedChunkIndex: number | null = null;
    let failureReason: string | null = null;

    const totalChunks = Math.ceil(activeProducts.length / productWritesPerChunk);
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
      const start = chunkIndex * productWritesPerChunk;
      const slice = activeProducts.slice(start, start + productWritesPerChunk);
      const nextCumulative = cumulativeDeactivatedCount + slice.length;
      const estimatedRemaining = Math.max(0, activeProducts.length - (start + slice.length));

      const chunkWrites: FirestoreCommitWrite[] = slice.map((row) => ({
        type: 'update',
        docPath: `products/${row.id}`,
        data: { status: 'draft' },
        updateFields: ['status'],
        serverTimestamps: ['updatedAt'],
      }));

      if (pairProgressInChunk) {
        chunkWrites.push({
          type: 'update',
          docPath: `suspendedSuppliers/${supplierId}`,
          data: {
            totalProducts,
            deactivatedProducts: nextCumulative,
            remainingActiveProducts: estimatedRemaining,
            deactivationComplete: false,
            operationId,
          },
          updateFields: [
            'totalProducts',
            'deactivatedProducts',
            'remainingActiveProducts',
            'deactivationComplete',
            'operationId',
          ],
          serverTimestamps: ['updatedAt'],
        });
      }

      try {
        await commitTracked(chunkWrites, true);
        cumulativeDeactivatedCount = nextCumulative;
        for (const row of slice) {
          affectedProductIds.push(row.id);
        }
        if (!pairProgressInChunk) {
          await commitTracked(
            [
              {
                type: 'update',
                docPath: `suspendedSuppliers/${supplierId}`,
                data: {
                  totalProducts,
                  deactivatedProducts: cumulativeDeactivatedCount,
                  remainingActiveProducts: estimatedRemaining,
                  deactivationComplete: false,
                  operationId,
                },
                updateFields: [
                  'totalProducts',
                  'deactivatedProducts',
                  'remainingActiveProducts',
                  'deactivationComplete',
                  'operationId',
                ],
                serverTimestamps: ['updatedAt'],
              },
            ],
            true,
          );
        }
      } catch (err) {
        failedChunkIndex = chunkIndex;
        failureReason =
          err instanceof Error ? err.message : 'Unknown Firestore batch commit failure.';
        break;
      }
    }

    // -----------------------------------------------------------------------
    // STEP 3: VERIFICATION PASS BEFORE REPORTING COMPLETION
    // -----------------------------------------------------------------------
    let remainingActiveCount: number | null = null;
    let verificationPagesScanned = 0;
    let verifiedTotalProducts = totalProducts;
    let verificationError: string | null = null;

    try {
      const verification = await queryAllDocsPaginated(
        db,
        {
          collectionId: 'products',
          filters: [{ field: 'supplierId', op: 'EQUAL', value: supplierId }],
          pageSize,
          maxPages,
        },
        idToken,
      );
      verificationPagesScanned = verification.pagesFetched;
      verifiedTotalProducts = verification.rows.length;
      remainingActiveCount = verification.rows.reduce(
        (acc, row) => acc + (String(row.data.status ?? '') === 'active' ? 1 : 0),
        0,
      );
    } catch (err) {
      verificationError =
        err instanceof Error ? err.message : 'Failed to verify remaining active products.';
    }

    const complete =
      failedChunkIndex === null &&
      verificationError === null &&
      remainingActiveCount === 0;

    const finalFailureReason = failureReason ?? verificationError;
    const maxCommitSize = commitSizes.length > 0 ? Math.max(...commitSizes) : 0;

    if (!complete) {
      const incTs = Date.now();
      const incSuffix = `${incTs}_${crypto.randomBytes(2).toString('hex')}`;
      const incLogId = `log_sinc_${incSuffix}`;
      const incActId = `supact_sinc_${incSuffix}`;
      const remainingLabel =
        remainingActiveCount === null ? 'unknown' : String(remainingActiveCount);
      const incompleteSummary = `Incomplete suspension for supplier ${supplierId} (${operationId}): paused ${affectedProductIds.length} active listing(s) this attempt (${cumulativeDeactivatedCount} cumulative), ${remainingLabel} active remaining. Barrier stays active. Error: ${finalFailureReason ?? 'Active products remain'}`.slice(
        0,
        500,
      );

      try {
        await commitTracked(
          [
            {
              type: 'update',
              docPath: `suspendedSuppliers/${supplierId}`,
              data: {
                suspended: true,
                deactivationComplete: false,
                totalProducts: verifiedTotalProducts,
                deactivatedProducts: cumulativeDeactivatedCount,
                remainingActiveProducts: remainingActiveCount ?? Math.max(0, activeProducts.length - affectedProductIds.length),
                operationId,
              },
              updateFields: [
                'suspended',
                'deactivationComplete',
                'totalProducts',
                'deactivatedProducts',
                'remainingActiveProducts',
                'operationId',
              ],
              serverTimestamps: ['updatedAt'],
            },
            {
              type: 'create',
              docPath: `supplierActivity/${incActId}`,
              data: {
                activityId: incActId,
                supplierId,
                actorUid,
                action: 'admin_supplier_suspension_incomplete',
                summary: incompleteSummary,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${incLogId}`,
              data: {
                logId: incLogId,
                actorUid,
                action: 'admin_supplier_suspension_incomplete',
                resourceType: 'supplier',
                resourceId: supplierId,
                environment: 'sandbox',
                summary: incompleteSummary,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          false,
        );
      } catch {
        // Preserve original failure details even if recording the incomplete audit log fails.
      }

      return {
        complete: false,
        barrierActive: true,
        supplierStatus: 'suspended',
        operationId,
        resumed,
        alreadySuspended,
        alreadyComplete: false,
        auditLogSkipped: false,
        totalProducts: verifiedTotalProducts,
        alreadyDraftCount,
        otherStatusCount,
        deactivatedProductCount: affectedProductIds.length,
        cumulativeDeactivatedCount,
        remainingActiveCount,
        affectedProductIds,
        pagesScanned,
        verificationPagesScanned,
        commitCount: commitSizes.length,
        commitSizes,
        maxCommitSize: commitSizes.length > 0 ? Math.max(...commitSizes) : 0,
        retryAttempts,
        failedChunkIndex,
        failureReason:
          finalFailureReason ??
          `Verification detected ${remainingActiveCount} active product(s) still remaining.`,
      };
    }

    // Verified 0 active products remaining -> finalize barrier and emit completion audit log.
    const sampleIds =
      affectedProductIds.length > 0
        ? ` [${affectedProductIds.slice(0, 8).join(', ')}]`
        : '';
    const completionSummary = `Admin ${actorEmail} marked supplier suspended. Paused ${affectedProductIds.length} active listing(s)${sampleIds}. Cumulative paused: ${cumulativeDeactivatedCount}. Verified 0 active remaining. Reason: ${reasonText}`.slice(
      0,
      500,
    );
    const doneLogId = `log_sd_${operationId}`;
    const doneActId = `supact_sd_${operationId}`;

    const finalizeWrites: FirestoreCommitWrite[] = [
      {
        type: 'update',
        docPath: `suspendedSuppliers/${supplierId}`,
        data: {
          suspended: true,
          deactivationComplete: true,
          totalProducts: verifiedTotalProducts,
          deactivatedProducts: cumulativeDeactivatedCount,
          remainingActiveProducts: 0,
          operationId,
        },
        updateFields: [
          'suspended',
          'deactivationComplete',
          'totalProducts',
          'deactivatedProducts',
          'remainingActiveProducts',
          'operationId',
        ],
        serverTimestamps: ['updatedAt'],
      },
      {
        type: 'create',
        docPath: `supplierActivity/${doneActId}`,
        data: {
          activityId: doneActId,
          supplierId,
          actorUid,
          action: 'admin_supplier_suspended',
          summary: completionSummary,
        },
        serverTimestamps: ['createdAt', 'updatedAt'],
      },
      {
        type: 'create',
        docPath: `auditLogs/${doneLogId}`,
        data: {
          logId: doneLogId,
          actorUid,
          action: 'admin_supplier_suspended',
          resourceType: 'supplier',
          resourceId: supplierId,
          environment: 'sandbox',
          summary: `Admin reviewed supplier ${supplierId}: suspended. Paused ${affectedProductIds.length} active listing(s)${sampleIds}. Verified 0 active remaining. Reason: ${reasonText}`.slice(
            0,
            500,
          ),
        },
        serverTimestamps: ['createdAt', 'updatedAt'],
      },
    ];

    try {
      await commitTracked(finalizeWrites, true);
    } catch (err) {
      if (isAlreadyExistsError(err)) {
        // Already finalized idempotently for this operationId.
        await commitTracked(finalizeWrites.slice(0, 1), true);
      } else {
        throw err;
      }
    }

    return {
      complete: true,
      barrierActive: true,
      supplierStatus: 'suspended',
      operationId,
      resumed,
      alreadySuspended,
      alreadyComplete: false,
      auditLogSkipped: false,
      totalProducts: verifiedTotalProducts,
      alreadyDraftCount,
      otherStatusCount,
      deactivatedProductCount: affectedProductIds.length,
      cumulativeDeactivatedCount,
      remainingActiveCount: 0,
      affectedProductIds,
      pagesScanned,
      verificationPagesScanned,
      commitCount: commitSizes.length,
      commitSizes,
      maxCommitSize: commitSizes.length > 0 ? Math.max(...commitSizes) : maxCommitSize,
      retryAttempts,
      failedChunkIndex: null,
      failureReason: null,
    };
  });
}
