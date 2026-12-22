import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import {
  FIRESTORE_MAX_COMMIT_WRITES,
  type FirestoreClient,
  type FirestoreCommitWrite,
  type FirestoreQueryOptions,
} from './firestoreRest.ts';
import {
  DEFAULT_SUSPENSION_CHUNK_SIZE,
  executeSupplierSuspensionCascade,
  loadSuspendedSupplierIds,
  queryAllDocsPaginated,
} from './supplierSuspension.ts';

interface StrictFirestoreHarness {
  client: FirestoreClient;
  store: Map<string, Record<string, unknown>>;
  commitLog: number[];
  setCommitHook: (hook: ((writes: FirestoreCommitWrite[], callIndex: number) => void | Promise<void>) | null) => void;
  resetCommitLog: () => void;
  countSupplierProductsByStatus: (supplierId: string) => Record<string, number>;
}

/**
 * Strict in-memory Firestore simulation enforcing:
 * - Hard 500-write commit limit (`FIRESTORE_MAX_COMMIT_WRITES`)
 * - Deterministic `__name__` ASC/DESC sorting and `startAfter` cursor pagination
 * - Unique `create` precondition and `update` existence precondition
 * - `createdAt` immutability on `update` (mirroring firestore.rules)
 * - Fault injection hook for simulating middle-chunk and transient failures
 */
function createStrictInMemoryFirestore(): StrictFirestoreHarness {
  const store = new Map<string, Record<string, unknown>>();
  const versions = new Map<string, string>();
  const commitLog: number[] = [];
  let seq = 0;
  let commitCallIndex = 0;
  let commitHook: ((writes: FirestoreCommitWrite[], callIndex: number) => void | Promise<void>) | null = null;

  const nextVersion = () => {
    seq += 1;
    return `2026-12-19T00:00:${String(Math.floor(seq / 1000)).padStart(2, '0')}.${String(seq % 1000).padStart(3, '0')}Z`;
  };

  const client: FirestoreClient = {
    async getDoc(docPath: string) {
      const data = store.get(docPath);
      return data ? { ...data } : null;
    },
    async getDocWithMeta(docPath: string) {
      const data = store.get(docPath);
      if (!data) return null;
      return {
        data: { ...data },
        updateTime: versions.get(docPath) ?? '2026-12-19T00:00:00.000Z',
      };
    },
    async createDoc(docPath: string, data: Record<string, unknown>) {
      if (store.has(docPath)) {
        throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Document already exists: ${docPath}`);
      }
      const now = nextVersion();
      store.set(docPath, { ...data, createdAt: now, updatedAt: now });
      versions.set(docPath, now);
    },
    async updateDocFields(docPath: string, data: Record<string, unknown>) {
      const existing = store.get(docPath);
      if (!existing) {
        throw new ApiHttpError(404, 'FIRESTORE_NOT_FOUND', `Document not found: ${docPath}`);
      }
      const now = nextVersion();
      store.set(docPath, { ...existing, ...data, updatedAt: now });
      versions.set(docPath, now);
    },
    async deleteDoc(docPath: string) {
      store.delete(docPath);
      versions.delete(docPath);
    },
    async commitWrites(writes: FirestoreCommitWrite[]) {
      if (writes.length === 0) return;
      if (writes.length > FIRESTORE_MAX_COMMIT_WRITES) {
        throw new ApiHttpError(
          400,
          'FIRESTORE_BATCH_LIMIT_EXCEEDED',
          `Firestore commit exceeds maximum of ${FIRESTORE_MAX_COMMIT_WRITES} writes (got ${writes.length}).`,
        );
      }

      const thisCallIndex = commitCallIndex;
      commitCallIndex += 1;
      if (commitHook) {
        await commitHook(writes, thisCallIndex);
      }

      for (const write of writes) {
        if (write.type === 'create' && store.has(write.docPath)) {
          throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Document already exists: ${write.docPath}`);
        }
        if (write.type === 'update' && !store.has(write.docPath)) {
          throw new ApiHttpError(404, 'FIRESTORE_NOT_FOUND', `Document not found: ${write.docPath}`);
        }
        if (write.type === 'update' && write.serverTimestamps?.includes('createdAt')) {
          throw new ApiHttpError(
            403,
            'FIRESTORE_PERMISSION_DENIED',
            `Refusing update that mutates immutable createdAt on ${write.docPath}.`,
          );
        }
        if (write.expectedUpdateTime !== undefined && versions.get(write.docPath) !== write.expectedUpdateTime) {
          throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Precondition mismatch on ${write.docPath}`);
        }
      }

      commitLog.push(writes.length);
      const now = nextVersion();
      for (const write of writes) {
        if (write.type === 'delete') {
          store.delete(write.docPath);
          versions.delete(write.docPath);
        } else if (write.type === 'create') {
          store.set(write.docPath, { ...(write.data ?? {}), createdAt: now, updatedAt: now });
          versions.set(write.docPath, now);
        } else {
          const existing = store.get(write.docPath) ?? {};
          store.set(write.docPath, { ...existing, ...(write.data ?? {}), updatedAt: now });
          versions.set(write.docPath, now);
        }
      }
    },
    async runQuery(query: FirestoreQueryOptions) {
      let results: Array<{ id: string; data: Record<string, unknown> }> = [];
      const prefix = `${query.collectionId}/`;
      for (const [docPath, data] of store.entries()) {
        if (!docPath.startsWith(prefix)) continue;
        const remainder = docPath.slice(prefix.length);
        if (remainder.includes('/')) continue;
        let matches = true;
        for (const filter of query.filters ?? []) {
          const val = data[filter.field];
          if ((filter.op ?? 'EQUAL') === 'EQUAL' && val !== filter.value) {
            matches = false;
            break;
          }
          if (filter.op === 'NOT_EQUAL' && val === filter.value) {
            matches = false;
            break;
          }
          if (filter.op === 'NOT_IN' && Array.isArray(filter.value) && filter.value.includes(val)) {
            matches = false;
            break;
          }
          if (filter.op === 'IN' && Array.isArray(filter.value) && !filter.value.includes(val)) {
            matches = false;
            break;
          }
        }
        if (matches) {
          results.push({ id: remainder, data: { ...data } });
        }
      }

      if (query.orderByField === '__name__') {
        const dir = query.orderDirection === 'DESCENDING' ? -1 : 1;
        results.sort((a, b) => (a.id < b.id ? -dir : a.id > b.id ? dir : 0));
      }

      if (query.startAfter && query.startAfter.length > 0 && query.orderByField === '__name__') {
        const rawCursor = String(query.startAfter[0]);
        const cursorId = rawCursor.includes('/') ? rawCursor.split('/').pop() || rawCursor : rawCursor;
        const isDesc = query.orderDirection === 'DESCENDING';
        results = results.filter((r) => (isDesc ? r.id < cursorId : r.id > cursorId));
      }

      if (query.limit && query.limit > 0) {
        return results.slice(0, query.limit);
      }
      return results;
    },
  };

  return {
    client,
    store,
    commitLog,
    setCommitHook(hook) {
      commitHook = hook;
    },
    resetCommitLog() {
      commitLog.length = 0;
      commitCallIndex = 0;
    },
    countSupplierProductsByStatus(supplierId: string) {
      const counts: Record<string, number> = {};
      for (const [docPath, data] of store.entries()) {
        if (!docPath.startsWith('products/')) continue;
        if (data.supplierId !== supplierId) continue;
        const status = String(data.status ?? 'unknown');
        counts[status] = (counts[status] ?? 0) + 1;
      }
      return counts;
    },
  };
}

function seedSupplier(harness: StrictFirestoreHarness, supplierId: string, approvalStatus = 'approved') {
  const now = '2026-12-19T00:00:00.000Z';
  harness.store.set(`suppliers/${supplierId}`, {
    supplierId,
    ownerUid: supplierId,
    businessName: `Test Supplier ${supplierId}`,
    contactEmail: `${supplierId}@example.com`,
    contactPhone: '+2348000000000',
    categoriesSupported: ['Gaming credits'],
    complianceAttestationAccepted: true,
    approvalStatus,
    reviewedByAdminUid: 'uid-admin-1',
    reviewNotes: 'Approved for test.',
    createdAt: now,
    updatedAt: now,
  });
}

function seedProducts(
  harness: StrictFirestoreHarness,
  supplierId: string,
  count: number,
  statusFn: (index: number) => 'active' | 'draft' | 'rejected' | 'pending_approval' = () => 'active',
  prefix = 'prod',
) {
  const now = '2026-12-19T00:00:00.000Z';
  for (let i = 0; i < count; i += 1) {
    const productId = `${prefix}_${String(i).padStart(4, '0')}`;
    harness.store.set(`products/${productId}`, {
      productId,
      supplierId,
      name: `Digital Item ${i}`,
      category: 'Gaming credits',
      description: `Compliant sandbox gaming top-up item #${i}.`,
      region: 'NG',
      deliveryMethod: 'Digital PIN',
      supplierCostKobo: 100000,
      suggestedSellingPriceKobo: 150000,
      subscriptionEligibility: 'starter_and_pro',
      stockStatus: 'in_stock',
      fulfilmentMethod: 'instant_digital',
      estimatedFulfilmentTime: 'Within 5 minutes',
      status: statusFn(i),
      reviewNotes: '',
      createdAt: now,
      updatedAt: now,
    });
  }
}

async function startTestApp(harness: StrictFirestoreHarness) {
  harness.store.set('admins/uid-admin-1', {
    uid: 'uid-admin-1',
    grantedAt: '2026-12-19T00:00:00.000Z',
  });
  harness.store.set('subscriptions/uid-buyer-1', {
    uid: 'uid-buyer-1',
    planId: 'pro',
    billingPeriod: 'monthly',
    status: 'active',
    currentPeriodEnd: '2027-12-19T00:00:00.000Z',
    paymentRef: 'pay_test_buyer_1',
    updatedAt: '2026-12-19T00:00:00.000Z',
  });
  harness.store.set('stores/uid-buyer-1', {
    storeId: 'uid-buyer-1',
    ownerUid: 'uid-buyer-1',
    storeName: 'Buyer Test Store',
    storeSlug: 'buyer-test-store',
    defaultMarkupPercent: 50,
    productPriceOverrides: {},
    intendedPlanId: 'pro',
    status: 'draft_private',
  });
  harness.store.set('users/uid-buyer-1', {
    uid: 'uid-buyer-1',
    email: 'buyer@example.com',
    fullName: 'Test Buyer',
    role: 'reseller',
    emailVerified: true,
  });

  const mockVerifyToken: VerifyTokenFn = async (token: string) => {
    if (token === 'tok-admin') {
      return { uid: 'uid-admin-1', email: 'admin@example.com', emailVerified: true, name: 'Admin', idToken: token };
    }
    if (token === 'tok-buyer') {
      return { uid: 'uid-buyer-1', email: 'buyer@example.com', emailVerified: true, name: 'Buyer', idToken: token };
    }
    throw new ApiHttpError(401, 'INVALID_TOKEN', 'Invalid token');
  };

  const app = createServerApp({
    firebaseProjectId: 'test-project',
    verifyToken: mockVerifyToken,
    firestoreClient: harness.client,
    webhookSecret: 'test-secret',
    corsAllowedOrigins: 'http://localhost:3000',
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('supplier suspension: 520 active products cascade cleanly with bounded commits and 0 remaining', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_520');
  seedProducts(harness, 'sup_520', 520, () => 'active', 'p520');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    const res = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_520/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Bulk 520 suspension test.' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.suspensionComplete, true);
    assert.equal(body.barrierActive, true);
    assert.equal(body.totalProducts, 520);
    assert.equal(body.deactivatedProductCount, 520);
    assert.equal(body.cumulativeDeactivatedCount, 520);
    assert.equal(body.remainingActiveCount, 0);
    assert.ok(Number(body.maxCommitSize) <= DEFAULT_SUSPENSION_CHUNK_SIZE);
    assert.ok(Number(body.maxCommitSize) < FIRESTORE_MAX_COMMIT_WRITES);
    assert.deepEqual(harness.commitLog, body.commitSizes);
    assert.deepEqual(harness.countSupplierProductsByStatus('sup_520'), { draft: 520 });

    // Confirm non-PII barrier document contains zero private supplier fields
    const barrier = await harness.client.getDoc('suspendedSuppliers/sup_520');
    assert.equal(barrier?.suspended, true);
    assert.equal(barrier?.deactivationComplete, true);
    assert.equal(barrier?.remainingActiveProducts, 0);
    assert.equal('contactEmail' in (barrier ?? {}), false);
    assert.equal('contactPhone' in (barrier ?? {}), false);
    assert.equal('reviewNotes' in (barrier ?? {}), false);
  } finally {
    await close();
  }
});

test('supplier suspension: 1,200 active products cascade completely across multiple safe chunks', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_1200');
  seedProducts(harness, 'sup_1200', 1200, () => 'active', 'p1200');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    const res = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_1200/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Bulk 1200 suspension test.' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      suspensionComplete: boolean;
      barrierActive: boolean;
      totalProducts: number;
      deactivatedProductCount: number;
      remainingActiveCount: number;
      commitSizes: number[];
      maxCommitSize: number;
      pagesScanned: number;
      verificationPagesScanned: number;
    };
    assert.equal(body.suspensionComplete, true);
    assert.equal(body.barrierActive, true);
    assert.equal(body.totalProducts, 1200);
    assert.equal(body.deactivatedProductCount, 1200);
    assert.equal(body.remainingActiveCount, 0);
    assert.ok(body.pagesScanned >= 6);
    assert.ok(body.verificationPagesScanned >= 6);
    assert.ok(body.maxCommitSize <= DEFAULT_SUSPENSION_CHUNK_SIZE);
    assert.ok(body.maxCommitSize < FIRESTORE_MAX_COMMIT_WRITES);
    assert.ok(body.commitSizes.every((size) => size >= 1 && size <= DEFAULT_SUSPENSION_CHUNK_SIZE));
    assert.deepEqual(harness.commitLog, body.commitSizes);
    assert.deepEqual(harness.countSupplierProductsByStatus('sup_1200'), { draft: 1200 });
  } finally {
    await close();
  }
});

test('supplier suspension: mixed active, draft, and rejected products never stall pagination', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_mixed');
  // 260 draft, 310 active interleaved after/around drafts, 10 rejected = 580 total
  seedProducts(
    harness,
    'sup_mixed',
    580,
    (i) => {
      if (i < 220) return 'draft'; // Entire first page is already draft!
      if (i < 230) return 'rejected';
      if (i < 540) return 'active';
      return 'draft';
    },
    'pmix',
  );
  const { baseUrl, close } = await startTestApp(harness);

  try {
    const res = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_mixed/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Mixed status test.' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.totalProducts, 580);
    assert.equal(body.alreadyDraftCount, 260);
    assert.equal(body.otherStatusCount, 10);
    assert.equal(body.deactivatedProductCount, 310);
    assert.equal(body.remainingActiveCount, 0);
    assert.deepEqual(harness.countSupplierProductsByStatus('sup_mixed'), {
      draft: 570,
      rejected: 10,
    });
  } finally {
    await close();
  }
});

test('supplier suspension: middle-chunk failure returns 503, keeps barrier active, blocks catalog & checkout, and resumes cleanly on retry', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_fail');
  seedProducts(harness, 'sup_fail', 520, () => 'active', 'pfail');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    // Capture a historical order BEFORE suspension
    const preOrderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'pfail_0519', quantity: 1 }),
    });
    assert.equal(preOrderRes.status, 201);
    const preOrder = ((await preOrderRes.json()) as { order: Record<string, unknown> }).order;

    // Fail the 2nd product deactivation chunk (chunk index 1) persistently across retries
    // while allowing Step 1 barrier + chunk index 0 (first 199 products) to commit cleanly.
    let chunk0Committed = false;
    harness.setCommitHook((writes) => {
      const productWrites = writes.filter((w) => w.docPath.startsWith('products/'));
      if (productWrites.length === 0) return;
      if (!chunk0Committed) {
        chunk0Committed = true;
        return;
      }
      throw new ApiHttpError(503, 'FIRESTORE_UNAVAILABLE', 'Simulated middle-chunk outage.');
    });

    const attempt1 = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_fail/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Failure injection test.' }),
    });
    assert.equal(attempt1.status, 503);
    const json1 = (await attempt1.json()) as {
      error: { code: string };
      barrierActive: boolean;
      suspensionComplete: boolean;
      operationId: string;
      deactivatedProductCount: number;
      remainingActiveCount: number;
      failedChunkIndex: number;
      retryAttempts: number;
    };
    assert.equal(json1.error.code, 'SUPPLIER_SUSPENSION_INCOMPLETE');
    assert.equal(json1.barrierActive, true);
    assert.equal(json1.suspensionComplete, false);
    assert.equal(json1.deactivatedProductCount, 199);
    assert.equal(json1.remainingActiveCount, 321);
    assert.equal(json1.failedChunkIndex, 1);
    assert.equal(json1.retryAttempts, 2); // Exhausted 2 retries on failing chunk

    // Supplier is already marked suspended + product #519 is STILL active in Firestore
    assert.equal((await harness.client.getDoc('suppliers/sup_fail'))?.approvalStatus, 'suspended');
    assert.equal((await harness.client.getDoc('products/pfail_0519'))?.status, 'active');

    // IMMEDIATELY excluded from buyer-facing catalogue & assistant despite 321 active docs remaining
    const catalogRes = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer tok-buyer' },
    });
    assert.equal(catalogRes.status, 200);
    const catalogJson = (await catalogRes.json()) as { products: Array<{ supplierId: string }> };
    assert.equal(catalogJson.products.filter((p) => p.supplierId === 'sup_fail').length, 0);

    const assistantRes = await fetch(`${baseUrl}/api/v1/catalog/assistant`, {
      headers: { Authorization: 'Bearer tok-buyer' },
    });
    assert.equal(assistantRes.status, 200);
    const assistantText = await assistantRes.text();
    assert.equal(assistantText.includes('pfail_0519'), false);

    // IMMEDIATELY rejected from eligible-check
    const eligibleRes = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'pfail_0519' }),
    });
    assert.equal(eligibleRes.status, 404);

    // IMMEDIATELY rejected from checkout with explicit 409 SUPPLIER_SUSPENDED
    const blockedCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'pfail_0519', quantity: 1 }),
    });
    assert.equal(blockedCheckout.status, 409);
    assert.equal(
      ((await blockedCheckout.json()) as { error: { code: string } }).error.code,
      'SUPPLIER_SUSPENDED',
    );

    // Clear outage and retry -> resumes the same operationId and pauses remaining 321
    harness.setCommitHook(null);
    const attempt2 = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_fail/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Failure injection retry.' }),
    });
    assert.equal(attempt2.status, 200);
    const json2 = (await attempt2.json()) as {
      suspensionComplete: boolean;
      barrierActive: boolean;
      resumed: boolean;
      operationId: string;
      deactivatedProductCount: number;
      cumulativeDeactivatedCount: number;
      remainingActiveCount: number;
    };
    assert.equal(json2.suspensionComplete, true);
    assert.equal(json2.barrierActive, true);
    assert.equal(json2.resumed, true);
    assert.equal(json2.operationId, json1.operationId);
    assert.equal(json2.deactivatedProductCount, 321);
    assert.equal(json2.cumulativeDeactivatedCount, 520);
    assert.equal(json2.remainingActiveCount, 0);
    assert.deepEqual(harness.countSupplierProductsByStatus('sup_fail'), { draft: 520 });

    // Audit trail contains initiated, incomplete, AND completion logs
    const logsBeforeRepeat = await harness.client.runQuery({ collectionId: 'auditLogs', limit: 50 });
    const activityBeforeRepeat = await harness.client.runQuery({ collectionId: 'supplierActivity', limit: 50 });
    const actions = logsBeforeRepeat.map((r) => String(r.data.action));
    assert.ok(actions.includes('admin_supplier_suspension_initiated'));
    assert.ok(actions.includes('admin_supplier_suspension_incomplete'));
    assert.ok(actions.includes('admin_supplier_suspended'));

    // Historical order snapshot remains untouched
    const orderAfter = await harness.client.getDoc(`orders/${preOrder.orderId}`);
    assert.equal(orderAfter?.totalAmountKobo, preOrder.totalAmountKobo);
    assert.equal(orderAfter?.platformFeeKobo, preOrder.platformFeeKobo);
    assert.equal(orderAfter?.gatewayFeeKobo, preOrder.gatewayFeeKobo);
    assert.equal(orderAfter?.resellerEarningsKobo, preOrder.resellerEarningsKobo);

    // Repeated suspension request is idempotent with 0 remaining active AND creates NO duplicate audit/activity logs
    const attempt3 = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_fail/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Repeated idempotent request.' }),
    });
    assert.equal(attempt3.status, 200);
    const json3 = (await attempt3.json()) as Record<string, unknown>;
    assert.equal(json3.deactivatedProductCount, 0);
    assert.equal(json3.alreadyDraftCount, 520);
    assert.equal(json3.remainingActiveCount, 0);
    assert.equal(json3.suspensionComplete, true);
    assert.equal(json3.alreadyComplete, true);
    assert.equal(json3.auditLogSkipped, true);
    assert.equal(json3.operationId, json1.operationId);
    assert.equal(json3.commitCount, 0);

    const logsAfterRepeat = await harness.client.runQuery({ collectionId: 'auditLogs', limit: 50 });
    const activityAfterRepeat = await harness.client.runQuery({ collectionId: 'supplierActivity', limit: 50 });
    assert.equal(logsAfterRepeat.length, logsBeforeRepeat.length);
    assert.equal(activityAfterRepeat.length, activityBeforeRepeat.length);

    // Safety net: if an active listing somehow reappears while barrier says complete,
    // a repeated suspend request does NOT short-circuit and deactivates it cleanly.
    const resurrected = harness.store.get('products/pfail_0519')!;
    harness.store.set('products/pfail_0519', { ...resurrected, status: 'active' });
    const attempt4 = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_fail/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Safety re-check.' }),
    });
    assert.equal(attempt4.status, 200);
    const json4 = (await attempt4.json()) as Record<string, unknown>;
    assert.equal(json4.deactivatedProductCount, 1);
    assert.equal(json4.remainingActiveCount, 0);
    assert.equal(json4.auditLogSkipped, false);
    assert.equal((await harness.client.getDoc('products/pfail_0519'))?.status, 'draft');
  } finally {
    await close();
  }
});

test('supplier suspension: transient 503 on chunk recovers automatically within a single call', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_transient');
  seedProducts(harness, 'sup_transient', 520, () => 'active', 'ptran');

  let injectedOnce = false;
  harness.setCommitHook((writes, callIndex) => {
    if (!injectedOnce && callIndex === 2 && writes.some((w) => w.docPath.startsWith('products/'))) {
      injectedOnce = true;
      throw new ApiHttpError(503, 'FIRESTORE_UNAVAILABLE', 'One-time transient glitch.');
    }
  });

  const result = await executeSupplierSuspensionCascade({
    db: harness.client,
    supplierId: 'sup_transient',
    actorUid: 'uid-admin-1',
    actorEmail: 'admin@example.com',
    reasonText: 'Transient retry test.',
    retryBaseDelayMs: 0,
  });

  assert.equal(result.complete, true);
  assert.equal(result.deactivatedProductCount, 520);
  assert.equal(result.remainingActiveCount, 0);
  assert.equal(result.retryAttempts, 1);
  assert.deepEqual(harness.countSupplierProductsByStatus('sup_transient'), { draft: 520 });
});

test('supplier suspension: concurrent requests serialize cleanly with consistent totals', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_conc');
  seedProducts(harness, 'sup_conc', 520, () => 'active', 'pconc');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/v1/admin/suppliers/sup_conc/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Concurrent 1' }),
      }),
      fetch(`${baseUrl}/api/v1/admin/suppliers/sup_conc/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Concurrent 2' }),
      }),
      fetch(`${baseUrl}/api/v1/admin/suppliers/sup_conc/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Concurrent 3' }),
      }),
    ]);

    const bodies = await Promise.all(
      responses.map(async (r) => {
        assert.equal(r.status, 200);
        return (await r.json()) as {
          suspensionComplete: boolean;
          remainingActiveCount: number;
          deactivatedProductCount: number;
        };
      }),
    );

    const totalDeactivated = bodies.reduce((acc, b) => acc + b.deactivatedProductCount, 0);
    assert.equal(totalDeactivated, 520);
    assert.ok(bodies.every((b) => b.suspensionComplete && b.remainingActiveCount === 0));
    assert.deepEqual(harness.countSupplierProductsByStatus('sup_conc'), { draft: 520 });
  } finally {
    await close();
  }
});

test('supplier suspension: 0 products succeeds, non-admin is blocked (403), and re-approval clears barrier without auto-reactivating drafts', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_zero');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    // Non-admin blocked
    const forbidden = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_zero/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Unauthorized' }),
    });
    assert.equal(forbidden.status, 403);

    // Zero-product suspension
    const suspendRes = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_zero/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Zero product suspend.' }),
    });
    assert.equal(suspendRes.status, 200);
    const suspendJson = (await suspendRes.json()) as Record<string, unknown>;
    assert.equal(suspendJson.totalProducts, 0);
    assert.equal(suspendJson.deactivatedProductCount, 0);
    assert.equal(suspendJson.remainingActiveCount, 0);
    assert.equal(suspendJson.barrierActive, true);
    assert.equal(suspendJson.suspensionComplete, true);

    // Add a draft product and re-approve supplier -> barrier cleared, draft stays draft
    seedProducts(harness, 'sup_zero', 1, () => 'draft', 'pzero');
    const reapproveRes = await fetch(`${baseUrl}/api/v1/admin/suppliers/sup_zero/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Re-approved after audit.' }),
    });
    assert.equal(reapproveRes.status, 200);
    const reapproveJson = (await reapproveRes.json()) as Record<string, unknown>;
    assert.equal(reapproveJson.barrierActive, false);
    assert.equal(await harness.client.getDoc('suspendedSuppliers/sup_zero'), null);
    assert.equal((await harness.client.getDoc('products/pzero_0000'))?.status, 'draft');
    assert.equal((await loadSuspendedSupplierIds(harness.client)).size, 0);
  } finally {
    await close();
  }
});

test('catalog pagination & Firestore 500-write guard: >100 active products returned and 501-write commit rejected', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_large_ok', 'approved');
  seedProducts(harness, 'sup_large_ok', 245, () => 'active', 'plarge');
  const { baseUrl, close } = await startTestApp(harness);

  try {
    const res = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer tok-buyer' },
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as { products: Array<{ supplierId: string }> };
    assert.equal(json.products.filter((p) => p.supplierId === 'sup_large_ok').length, 245);

    // Direct >500 write commit must fail loudly
    const tooManyWrites: FirestoreCommitWrite[] = Array.from({ length: 501 }, (_, i) => ({
      type: 'upsert',
      docPath: `products/overflow_${i}`,
      data: { status: 'draft' },
    }));
    await assert.rejects(
      () => harness.client.commitWrites(tooManyWrites),
      (err: unknown) => err instanceof ApiHttpError && err.code === 'FIRESTORE_BATCH_LIMIT_EXCEEDED',
    );

    // queryAllDocsPaginated retrieves all 245 rows cleanly
    const paged = await queryAllDocsPaginated(harness.client, {
      collectionId: 'products',
      filters: [{ field: 'supplierId', op: 'EQUAL', value: 'sup_large_ok' }],
      pageSize: 100,
    });
    assert.equal(paged.rows.length, 245);
    assert.equal(paged.pagesFetched, 3);
  } finally {
    await close();
  }
});

test('cursor hardening: rejects stalled and non-monotonic document IDs within and across pages', async () => {
  const makePageClient = (pages: Array<Array<{ id: string; data: Record<string, unknown> }>>): FirestoreClient => {
    let i = 0;
    return {
      async getDoc() { return null; },
      async createDoc() {},
      async updateDocFields() {},
      async deleteDoc() {},
      async commitWrites() {},
      async runQuery() { return pages[i++] ?? []; },
    };
  };

  // Cross-page stalled cursor
  await assert.rejects(
    () =>
      queryAllDocsPaginated(makePageClient([[{ id: 'p_002', data: {} }], [{ id: 'p_002', data: {} }]]), {
        collectionId: 'products',
        pageSize: 1,
      }),
    (err: unknown) => err instanceof ApiHttpError && err.code === 'PAGINATION_CURSOR_STALLED',
  );

  // Cross-page non-monotonic / backward cursor
  await assert.rejects(
    () =>
      queryAllDocsPaginated(makePageClient([[{ id: 'p_005', data: {} }], [{ id: 'p_002', data: {} }]]), {
        collectionId: 'products',
        pageSize: 1,
      }),
    (err: unknown) => err instanceof ApiHttpError && err.code === 'PAGINATION_CURSOR_OUT_OF_ORDER',
  );

  // Intra-page duplicate ID
  await assert.rejects(
    () =>
      queryAllDocsPaginated(
        makePageClient([[{ id: 'p_001', data: {} }, { id: 'p_001', data: {} }]]),
        { collectionId: 'products', pageSize: 5 },
      ),
    (err: unknown) => err instanceof ApiHttpError && err.code === 'PAGINATION_CURSOR_STALLED',
  );

  // Intra-page backward/out-of-order ID
  await assert.rejects(
    () =>
      queryAllDocsPaginated(
        makePageClient([[{ id: 'p_003', data: {} }, { id: 'p_001', data: {} }]]),
        { collectionId: 'products', pageSize: 5 },
      ),
    (err: unknown) => err instanceof ApiHttpError && err.code === 'PAGINATION_CURSOR_OUT_OF_ORDER',
  );

  // Valid strictly monotonic ascending pages succeed
  const ok = await queryAllDocsPaginated(
    makePageClient([
      [{ id: 'p_001', data: {} }, { id: 'p_002', data: {} }],
      [{ id: 'p_003', data: {} }],
    ]),
    { collectionId: 'products', pageSize: 2 },
  );
  assert.deepEqual(
    ok.rows.map((r) => r.id),
    ['p_001', 'p_002', 'p_003'],
  );
  assert.equal(ok.pagesFetched, 2);
});

test('direct Firestore product read rules (in-memory rule-logic simulation — NOT Firestore Emulator) & NOT_IN catalog fallback', async () => {
  const harness = createStrictInMemoryFirestore();
  seedSupplier(harness, 'sup_approved', 'approved');
  seedSupplier(harness, 'sup_susp', 'approved');
  seedProducts(harness, 'sup_approved', 2, () => 'active', 'pok');
  seedProducts(harness, 'sup_susp', 3, () => 'active', 'psusp');

  const isValidId = (id: unknown): id is string =>
    typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);

  // Exact mirror of firestore.rules: isProductSupplierAllowedForBuyer + match /products/{productId} get/list
  const canReadProductDoc = (
    caller: { uid: string; emailVerified: boolean; isAdmin: boolean },
    doc: Record<string, unknown>,
  ): boolean => {
    if (!caller.emailVerified) return false;
    if (caller.isAdmin) return true;
    if (doc.supplierId === caller.uid) return true;
    if (doc.status !== 'active') return false;
    if (!isValidId(doc.supplierId)) return false;
    const barrier = harness.store.get(`suspendedSuppliers/${doc.supplierId}`);
    return !barrier || barrier.suspended !== true;
  };

  const buyer = { uid: 'uid-buyer-1', emailVerified: true, isAdmin: false };
  const supOwner = { uid: 'sup_susp', emailVerified: true, isAdmin: false };
  const admin = { uid: 'uid-admin-1', emailVerified: true, isAdmin: true };

  // State 1: Approved supplier -> buyer ALLOWED
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/pok_0000')!), true);
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0000')!), true);

  // State 2: Suspended supplier with ALL products still active (barrier active before deactivation)
  harness.store.set('suspendedSuppliers/sup_susp', {
    supplierId: 'sup_susp',
    suspended: true,
    deactivationComplete: false,
    totalProducts: 3,
    deactivatedProducts: 0,
    remainingActiveProducts: 3,
    operationId: 'op_1',
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-19T00:00:00.000Z',
  });
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/pok_0000')!), true);
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0000')!), false);
  assert.equal(canReadProductDoc(supOwner, harness.store.get('products/psusp_0000')!), true);
  assert.equal(canReadProductDoc(admin, harness.store.get('products/psusp_0000')!), true);

  // State 3: Partially deactivated (1 draft, 2 active) -> ALL buyer access denied, owner/admin allowed
  harness.store.set('products/psusp_0000', { ...harness.store.get('products/psusp_0000')!, status: 'draft' });
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0000')!), false);
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0001')!), false);
  assert.equal(canReadProductDoc(supOwner, harness.store.get('products/psusp_0000')!), true);
  assert.equal(canReadProductDoc(admin, harness.store.get('products/psusp_0001')!), true);

  // Malformed supplierId -> fail-closed for buyer
  assert.equal(canReadProductDoc(buyer, { status: 'active', supplierId: 'bad/id!' }), false);

  // Verify Express loadMergedCatalog falls back to NOT_IN when broad status=='active' list returns 403
  const baseRunQuery = harness.client.runQuery.bind(harness.client);
  let sawNotInFallback = false;
  harness.client.runQuery = async (query: FirestoreQueryOptions, idToken?: string) => {
    if (query.collectionId === 'products' && idToken === 'tok-buyer') {
      const hasNotIn = (query.filters ?? []).some((f) => f.op === 'NOT_IN' && f.field === 'supplierId');
      if (hasNotIn) {
        sawNotInFallback = true;
      }
      const rows = await baseRunQuery(query, idToken);
      if (rows.some((r) => !canReadProductDoc(buyer, r.data))) {
        throw new ApiHttpError(403, 'FIRESTORE_PERMISSION_DENIED', 'Simulated Firestore list rule denial.');
      }
      return rows;
    }
    return baseRunQuery(query, idToken);
  };

  const { baseUrl, close } = await startTestApp(harness);
  try {
    const catRes = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer tok-buyer' },
    });
    assert.equal(catRes.status, 200);
    assert.equal(sawNotInFallback, true);
    const catJson = (await catRes.json()) as { products: Array<{ supplierId: string }> };
    assert.equal(catJson.products.filter((p) => p.supplierId === 'sup_approved').length, 2);
    assert.equal(catJson.products.filter((p) => p.supplierId === 'sup_susp').length, 0);
  } finally {
    await close();
  }

  // State 4: Fully suspended (all draft) -> buyer denied
  for (const id of ['psusp_0001', 'psusp_0002']) {
    harness.store.set(`products/${id}`, { ...harness.store.get(`products/${id}`)!, status: 'draft' });
  }
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0001')!), false);

  // State 5: Re-approved (barrier deleted) -> drafts stay denied until individually activated
  harness.store.delete('suspendedSuppliers/sup_susp');
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0000')!), false);
  harness.store.set('products/psusp_0000', { ...harness.store.get('products/psusp_0000')!, status: 'active' });
  assert.equal(canReadProductDoc(buyer, harness.store.get('products/psusp_0000')!), true);
});

test('firestore.rules static check: suspendedSuppliers barrier is non-PII, verified-read, admin-write, and enforced on /products get/list', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  assert.ok(rulesText.includes('function isValidSuspendedSupplier(data, supplierId)'));
  assert.ok(rulesText.includes('function isProductSupplierAllowedForBuyer(supplierId)'));
  assert.ok(rulesText.includes('match /suspendedSuppliers/{supplierId}'));
  assert.ok(rulesText.includes('allow get: if isValidId(supplierId) && isVerified();'));
  assert.ok(rulesText.includes('allow list: if isVerified();'));
  assert.ok(rulesText.includes('allow create: if isAdmin()'));
  assert.ok(rulesText.includes('allow update: if isAdmin()'));
  assert.ok(rulesText.includes('allow delete: if isAdmin();'));
  assert.ok(rulesText.includes('isProductSupplierAllowedForBuyer(resource.data.supplierId)'));
  assert.ok(rulesText.includes('!exists(/databases/$(database)/documents/suspendedSuppliers/$(supplierId))'));
  assert.ok(rulesText.includes('get(/databases/$(database)/documents/suspendedSuppliers/$(supplierId)).data.suspended != true'));
  // Suppliers collection remains strictly owner/admin private and unreferenced by buyer /products read
  const productsRuleBlock = rulesText.slice(
    rulesText.indexOf('match /products/{productId}'),
    rulesText.indexOf('allow create: if isVerified()', rulesText.indexOf('match /products/{productId}')),
  );
  assert.equal(productsRuleBlock.includes('/suppliers/'), false);
  assert.ok(productsRuleBlock.includes('isAdmin()'));
  assert.ok(productsRuleBlock.includes('resource.data.supplierId == request.auth.uid'));
  const barrierBlock = rulesText.slice(
    rulesText.indexOf('function isValidSuspendedSupplier'),
    rulesText.indexOf('function isProductSupplierAllowedForBuyer'),
  );
  assert.equal(barrierBlock.includes('contactEmail'), false);
  assert.equal(barrierBlock.includes('contactPhone'), false);
  assert.equal(barrierBlock.includes('reviewNotes'), false);
});
