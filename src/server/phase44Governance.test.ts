import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import { matchAppRoute } from '../lib/router.ts';
import { CANONICAL_DEMO_PRODUCTS, DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import {
  getPlanPricingKobo,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
} from '../lib/payments.ts';
import {
  DEMO_SEED_CORRIDOR_ISO_CODES,
  VIRTUAL_NUMBER_COUNTRIES,
} from '../data/virtualNumberCountries.ts';
import { findAdminNavItem } from '../components/admin/navigation/adminNavConfig.ts';
import type {
  AdminProductDetailResponse,
  AdminProductsListResponse,
  AdminSupplierDetailResponse,
  AdminSuppliersListResponse,
  AdminVirtualNumberOfferingsResponse,
} from '../lib/adminGovernance.ts';

function createMemoryFirestore(): FirestoreClient & {
  store: Map<string, Record<string, unknown>>;
} {
  const store = new Map<string, Record<string, unknown>>();
  let seq = 0;

  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const applyWrite = (w: FirestoreCommitWrite) => {
    const nowIso = new Date().toISOString();
    if (w.type === 'delete') {
      store.delete(w.docPath);
      return;
    }
    const existing = store.get(w.docPath);
    if (w.type === 'create' && existing) {
      throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Already exists: ${w.docPath}`);
    }
    if (w.type === 'update' && !existing) {
      throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Missing doc: ${w.docPath}`);
    }
    const base = w.type === 'update' && existing ? clone(existing) : {};
    const nextData = w.data ? clone(w.data) : {};
    if (w.updateFields && w.updateFields.length > 0 && existing) {
      for (const f of w.updateFields) {
        if (f in nextData) base[f] = nextData[f];
      }
    } else {
      Object.assign(base, nextData);
    }
    for (const ts of w.serverTimestamps ?? []) {
      base[ts] = nowIso;
    }
    base.__updateTime = `${nowIso}_${++seq}`;
    store.set(w.docPath, base);
  };

  return {
    store,
    async getDoc(docPath) {
      const found = store.get(docPath);
      return found ? clone(found) : null;
    },
    async getDocWithMeta(docPath) {
      const found = store.get(docPath);
      if (!found) return null;
      return {
        data: clone(found),
        updateTime: String(found.__updateTime ?? ''),
      };
    },
    async createDoc(docPath, data) {
      applyWrite({ type: 'create', docPath, data, serverTimestamps: ['createdAt', 'updatedAt'] });
    },
    async updateDocFields(docPath, data) {
      applyWrite({
        type: 'update',
        docPath,
        data,
        updateFields: Object.keys(data),
        serverTimestamps: ['updatedAt'],
      });
    },
    async deleteDoc(docPath) {
      applyWrite({ type: 'delete', docPath });
    },
    async commitWrites(writes) {
      for (const w of writes) applyWrite(w);
    },
    async runQuery(query: FirestoreQueryOptions) {
      const prefix = `${query.collectionId}/`;
      let rows: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const [docPath, data] of store.entries()) {
        if (!docPath.startsWith(prefix)) continue;
        const id = docPath.slice(prefix.length);
        if (id.includes('/')) continue;
        let match = true;
        for (const f of query.filters ?? []) {
          if (f.op === 'EQUAL' || !f.op) {
            if (data[f.field] !== f.value) {
              match = false;
              break;
            }
          }
        }
        if (match) rows.push({ id, data: clone(data) });
      }
      if (query.orderByField === '__name__') {
        rows.sort((a, b) =>
          query.orderDirection === 'DESCENDING'
            ? b.id.localeCompare(a.id)
            : a.id.localeCompare(b.id),
        );
      }
      if (query.startAfter && query.startAfter.length > 0 && query.orderByField === '__name__') {
        const cursorId = String(query.startAfter[0]);
        rows = rows.filter((r) =>
          query.orderDirection === 'DESCENDING' ? r.id < cursorId : r.id > cursorId,
        );
      }
      return query.limit ? rows.slice(0, query.limit) : rows;
    },
  };
}

async function withServer(
  app: ReturnType<typeof createServerApp>,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function makeTestApp(db: FirestoreClient) {
  const verifyToken: VerifyTokenFn = async (token) => {
    if (token === 'admin-token') {
      return {
        uid: 'admin-1',
        email: 'owner@hustlehub.test',
        emailVerified: true,
        name: 'Platform Owner',
        idToken: token,
      };
    }
    if (token === 'user-token') {
      return {
        uid: 'user-1',
        email: 'amina@example.com',
        emailVerified: true,
        name: 'Amina Bello',
        idToken: token,
      };
    }
    if (token === 'unverified-admin') {
      return {
        uid: 'admin-1',
        email: 'owner@hustlehub.test',
        emailVerified: false,
        name: 'Platform Owner',
        idToken: token,
      };
    }
    throw new ApiHttpError(401, 'AUTH_TOKEN_REVOKED', 'Token has been revoked.');
  };

  return createServerApp({
    nodeEnv: 'test',
    firebaseProjectId: 'test-project',
    verifyToken,
    firestoreClient: db,
  });
}

function seedGovernanceData(db: ReturnType<typeof createMemoryFirestore>) {
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });
  db.store.set('users/user-1', { uid: 'user-1', role: 'reseller', email: 'amina@example.com' });

  db.store.set('suppliers/sup-approved', {
    supplierId: 'sup-approved',
    ownerUid: 'owner-1',
    businessName: 'Telco Direct Nigeria',
    contactEmail: 'ops@telcodirect.test',
    contactPhone: '08030000001',
    categoriesSupported: ['Data & Airtime', 'Gift Cards'],
    complianceAttestationAccepted: true,
    approvalStatus: 'approved',
    reviewedByAdminUid: 'admin-1',
    reviewNotes: 'Verified sandbox supplier.',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-10T09:00:00.000Z',
  });

  db.store.set('suppliers/sup-pending', {
    supplierId: 'sup-pending',
    ownerUid: 'owner-2',
    businessName: 'SwiftVouchers Hub',
    contactEmail: 'hello@swiftvouchers.test',
    contactPhone: '08030000002',
    categoriesSupported: ['Streaming & Apps'],
    complianceAttestationAccepted: true,
    approvalStatus: 'pending_review',
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  });

  db.store.set('suppliers/sup-suspended', {
    supplierId: 'sup-suspended',
    ownerUid: 'owner-3',
    businessName: 'Legacy Keys Ltd',
    contactEmail: 'risk@legacykeys.test',
    contactPhone: '08030000003',
    categoriesSupported: ['Software Keys'],
    complianceAttestationAccepted: true,
    approvalStatus: 'suspended',
    reviewNotes: 'Chargeback review.',
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-12-15T08:00:00.000Z',
  });

  db.store.set('suspendedSuppliers/sup-suspended', {
    supplierId: 'sup-suspended',
    suspended: true,
    suspendedAt: '2026-12-15T08:00:00.000Z',
    reason: 'Chargeback review.',
    operationId: 'sus_op_1',
    deactivationComplete: true,
  });

  db.store.set('supplierActivity/supact-1', {
    activityId: 'supact-1',
    supplierId: 'sup-approved',
    actorUid: 'admin-1',
    action: 'supplier_approved',
    summary: 'Approved Telco Direct Nigeria.',
    createdAt: '2026-12-10T09:05:00.000Z',
  });

  db.store.set('products/prod-active-1', {
    productId: 'prod-active-1',
    supplierId: 'sup-approved',
    name: 'MTN 2GB Direct Data Bundle',
    description: 'Verified instant data bundle.',
    category: 'Data & Airtime',
    supplierCostKobo: 50000,
    suggestedSellingPriceKobo: 70000,
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    availability: 'in_stock',
    subscriptionEligibility: 'starter_and_pro',
    fulfilmentMethod: 'api_instant',
    estimatedFulfilmentTime: 'Instant',
    status: 'active',
    isDemoData: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
  });

  db.store.set('products/prod-deferred-1', {
    productId: 'prod-deferred-1',
    supplierId: 'sup-approved',
    name: 'Instagram Growth Package',
    description: 'Deferred social media growth service.',
    category: 'Social Media Services',
    supplierCostKobo: 120000,
    suggestedSellingPriceKobo: 180000,
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    availability: 'in_stock',
    subscriptionEligibility: 'starter_and_pro',
    fulfilmentMethod: 'manual_queue',
    estimatedFulfilmentTime: '24 hours',
    status: 'pending_approval',
    isDemoData: false,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T12:00:00.000Z',
  });

  db.store.set('products/prod-suspended-sup', {
    productId: 'prod-suspended-sup',
    supplierId: 'sup-suspended',
    name: 'Office License Key',
    description: 'Pending key listing from suspended supplier.',
    category: 'Software Keys',
    supplierCostKobo: 400000,
    suggestedSellingPriceKobo: 650000,
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    availability: 'in_stock',
    subscriptionEligibility: 'pro_only',
    fulfilmentMethod: 'code_vault',
    estimatedFulfilmentTime: 'Instant',
    status: 'pending_approval',
    isDemoData: false,
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T12:00:00.000Z',
  });

  db.store.set('products/prod-pending-ok', {
    productId: 'prod-pending-ok',
    supplierId: 'sup-approved',
    name: 'Airtel 5GB Data Pin',
    description: 'Standard verified airtel data bundle pin.',
    category: 'Mobile airtime and data',
    supplierCostKobo: 150000,
    suggestedSellingPriceKobo: 200000,
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    availability: 'in_stock',
    subscriptionEligibility: 'starter_and_pro',
    fulfilmentMethod: 'api_instant',
    estimatedFulfilmentTime: 'Instant',
    status: 'pending_approval',
    isDemoData: false,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T12:00:00.000Z',
  });
}

test('Phase 4.4: All governance read endpoints enforce auth, token revocation, verified email, and admin RBAC', async () => {
  const db = createMemoryFirestore();
  seedGovernanceData(db);

  const endpoints = [
    '/api/v1/admin/suppliers',
    '/api/v1/admin/suppliers/sup-approved',
    '/api/v1/admin/products',
    '/api/v1/admin/products/prod-active-1',
    '/api/v1/admin/virtual-number-offerings',
  ];

  await withServer(makeTestApp(db), async (base) => {
    for (const ep of endpoints) {
      const noAuth = await fetch(`${base}${ep}`);
      assert.equal(noAuth.status, 401, `Expected 401 without token on ${ep}`);

      const revoked = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer revoked-token' },
      });
      assert.equal(revoked.status, 401, `Expected 401 on revoked token for ${ep}`);

      const unverified = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer unverified-admin' },
      });
      assert.equal(unverified.status, 403, `Expected 403 on unverified admin for ${ep}`);

      const nonAdmin = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer user-token' },
      });
      assert.equal(nonAdmin.status, 403, `Expected 403 on reseller caller for ${ep}`);
    }
  });
});

test('Phase 4.4: Suppliers directory supports search, status, barrierOnly, pagination, invalid cursor, and detail view', async () => {
  const db = createMemoryFirestore();
  seedGovernanceData(db);

  await withServer(makeTestApp(db), async (base) => {
    const auth = { Authorization: 'Bearer admin-token' };

    // Pagination limit=2
    const page1Res = await fetch(`${base}/api/v1/admin/suppliers?limit=2`, { headers: auth });
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as AdminSuppliersListResponse;
    assert.equal(page1.totalMatched, 3);
    assert.equal(page1.items.length, 2);
    assert.ok(page1.nextCursor);

    const page2Res = await fetch(
      `${base}/api/v1/admin/suppliers?limit=2&cursor=${encodeURIComponent(page1.nextCursor!)}`,
      { headers: auth },
    );
    assert.equal(page2Res.status, 200);
    const page2 = (await page2Res.json()) as AdminSuppliersListResponse;
    assert.equal(page2.items.length, 1);
    assert.equal(page2.nextCursor, null);

    // Invalid cursor -> 400
    const badCursor = await fetch(`${base}/api/v1/admin/suppliers?cursor=not-a-valid-cursor`, {
      headers: auth,
    });
    assert.equal(badCursor.status, 400);

    // barrierOnly=true
    const barrierRes = await fetch(`${base}/api/v1/admin/suppliers?barrierOnly=true`, {
      headers: auth,
    });
    assert.equal(barrierRes.status, 200);
    const barrierData = (await barrierRes.json()) as AdminSuppliersListResponse;
    assert.equal(barrierData.items.length, 1);
    assert.equal(barrierData.items[0].supplierId, 'sup-suspended');
    assert.equal(barrierData.items[0].suspensionBarrierActive, true);

    // Status + search filter
    const searchRes = await fetch(
      `${base}/api/v1/admin/suppliers?status=pending_review&q=swiftvouchers`,
      { headers: auth },
    );
    assert.equal(searchRes.status, 200);
    const searchData = (await searchRes.json()) as AdminSuppliersListResponse;
    assert.equal(searchData.items.length, 1);
    assert.equal(searchData.items[0].supplierId, 'sup-pending');

    // Detail view includes submitted products + activity history
    const detailRes = await fetch(`${base}/api/v1/admin/suppliers/sup-approved`, {
      headers: auth,
    });
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as AdminSupplierDetailResponse;
    assert.equal(detail.supplier.supplierId, 'sup-approved');
    assert.equal(detail.submittedProducts.length, 3);
    assert.equal(detail.activityHistory.length, 1);
    assert.equal(detail.activityHistory[0].action, 'supplier_approved');
    assert.equal(detail.suspensionBarrier, null);

    // Missing supplier -> 404
    const missing = await fetch(`${base}/api/v1/admin/suppliers/does-not-exist`, { headers: auth });
    assert.equal(missing.status, 404);
  });
});

test('Phase 4.4: Supplier approve, reject, suspend cascade, and re-approve preserve barrier recovery and draft safety', async () => {
  const db = createMemoryFirestore();
  seedGovernanceData(db);

  await withServer(makeTestApp(db), async (base) => {
    const auth = {
      Authorization: 'Bearer admin-token',
      'Content-Type': 'application/json',
    };

    // Approve pending supplier
    const approveRes = await fetch(`${base}/api/v1/admin/suppliers/sup-pending/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Compliance checked.' }),
    });
    assert.equal(approveRes.status, 200);
    assert.equal(db.store.get('suppliers/sup-pending')?.approvalStatus, 'approved');

    // Reject pending supplier (now approved -> rejected)
    const rejectRes = await fetch(`${base}/api/v1/admin/suppliers/sup-pending/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'rejected', reviewNotes: 'Missing docs.' }),
    });
    assert.equal(rejectRes.status, 200);
    assert.equal(db.store.get('suppliers/sup-pending')?.approvalStatus, 'rejected');

    // Suspend approved supplier -> cascades active listing prod-active-1 to draft & activates barrier
    const suspendRes = await fetch(`${base}/api/v1/admin/suppliers/sup-approved/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Fulfilment audit.' }),
    });
    assert.equal(suspendRes.status, 200);
    const suspendBody = (await suspendRes.json()) as {
      barrierActive: boolean;
      suspensionComplete: boolean;
      deactivatedProductCount: number;
    };
    assert.equal(suspendBody.barrierActive, true);
    assert.equal(suspendBody.suspensionComplete, true);
    assert.equal(suspendBody.deactivatedProductCount, 1);
    assert.equal(db.store.get('products/prod-active-1')?.status, 'draft');
    assert.ok(db.store.get('suspendedSuppliers/sup-approved'));

    // Re-approve suspended supplier -> clears barrier, keeps paused draft product inactive
    const reapproveRes = await fetch(`${base}/api/v1/admin/suppliers/sup-approved/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Audit passed.' }),
    });
    assert.equal(reapproveRes.status, 200);
    assert.equal(db.store.get('suppliers/sup-approved')?.approvalStatus, 'approved');
    assert.equal(db.store.get('suspendedSuppliers/sup-approved'), undefined);
    assert.equal(
      db.store.get('products/prod-active-1')?.status,
      'draft',
      'Re-approval must not auto-reactivate paused draft listings',
    );
  });
});

test('Phase 4.4: Products directory merges Firestore and canonical demo data, flags deferred Social Media Services, and enforces activation guards', async () => {
  const db = createMemoryFirestore();
  seedGovernanceData(db);

  await withServer(makeTestApp(db), async (base) => {
    const auth = {
      Authorization: 'Bearer admin-token',
      'Content-Type': 'application/json',
    };

    // Merged listing includes Firestore + demo items
    const allRes = await fetch(`${base}/api/v1/admin/products?limit=50`, { headers: auth });
    assert.equal(allRes.status, 200);
    const allData = (await allRes.json()) as AdminProductsListResponse;
    assert.ok(allData.items.some((p) => p.source === 'firestore' && p.productId === 'prod-active-1'));
    assert.ok(allData.items.some((p) => p.source === 'demo_catalog' && p.productId === 'prod-03'));
    assert.equal(allData.totalMatched, 4 + CANONICAL_DEMO_PRODUCTS.length);
    assert.ok(allData.facets.categories.includes('Social Media Services'));

    // Filter demo_catalog only
    const demoOnlyRes = await fetch(`${base}/api/v1/admin/products?source=demo_catalog&limit=50`, {
      headers: auth,
    });
    assert.equal(demoOnlyRes.status, 200);
    const demoOnly = (await demoOnlyRes.json()) as AdminProductsListResponse;
    assert.equal(demoOnly.items.length, CANONICAL_DEMO_PRODUCTS.length);

    // Canonical deferred demo product prod-03 is read-only & unavailable
    const prod03Res = await fetch(`${base}/api/v1/admin/products/prod-03`, { headers: auth });
    assert.equal(prod03Res.status, 200);
    const prod03 = (await prod03Res.json()) as AdminProductDetailResponse;
    assert.equal(prod03.product.source, 'demo_catalog');
    assert.equal(prod03.product.deferredCategory, true);
    assert.equal(prod03.product.sellable, false);
    assert.equal(prod03.canApprove, false);
    assert.equal(prod03.canReject, false);

    // Firestore deferred listing is blocked from activation (403 CATEGORY_DEFERRED)
    const defDetailRes = await fetch(`${base}/api/v1/admin/products/prod-deferred-1`, {
      headers: auth,
    });
    assert.equal(defDetailRes.status, 200);
    const defDetail = (await defDetailRes.json()) as AdminProductDetailResponse;
    assert.equal(defDetail.product.deferredCategory, true);
    assert.equal(defDetail.canApprove, false);

    const defReviewRes = await fetch(`${base}/api/v1/admin/products/prod-deferred-1/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Attempt deferred activation' }),
    });
    assert.equal(defReviewRes.status, 403);
    const defReviewBody = (await defReviewRes.json()) as { error: { code: string } };
    assert.equal(defReviewBody.error.code, 'CATEGORY_DEFERRED');

    // Product of suspended supplier is unavailable & blocked (409 SUPPLIER_NOT_APPROVED)
    const susDetailRes = await fetch(`${base}/api/v1/admin/products/prod-suspended-sup`, {
      headers: auth,
    });
    assert.equal(susDetailRes.status, 200);
    const susDetail = (await susDetailRes.json()) as AdminProductDetailResponse;
    assert.equal(susDetail.product.sellable, false);
    assert.equal(susDetail.product.suspensionBarrierActive, true);
    assert.equal(susDetail.canApprove, false);

    const susReviewRes = await fetch(`${base}/api/v1/admin/products/prod-suspended-sup/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Attempt suspended supplier' }),
    });
    assert.equal(susReviewRes.status, 409);
    const susReviewBody = (await susReviewRes.json()) as { error: { code: string } };
    assert.equal(susReviewBody.error.code, 'SUPPLIER_NOT_APPROVED');

    // Valid non-deferred pending product from approved supplier can be approved
    const okReviewRes = await fetch(`${base}/api/v1/admin/products/prod-pending-ok/review`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Approved after review.' }),
    });
    assert.equal(okReviewRes.status, 200);
    assert.equal(db.store.get('products/prod-pending-ok')?.status, 'active');

    // Filter by sellability=unavailable includes deferred & suspended supplier listings
    const unavailRes = await fetch(`${base}/api/v1/admin/products?sellability=unavailable&limit=50`, {
      headers: auth,
    });
    assert.equal(unavailRes.status, 200);
    const unavail = (await unavailRes.json()) as AdminProductsListResponse;
    assert.ok(unavail.items.some((p) => p.productId === 'prod-deferred-1'));
    assert.ok(unavail.items.some((p) => p.productId === 'prod-suspended-sup'));
    assert.ok(unavail.items.some((p) => p.productId === 'prod-03'));
  });
});

test('Phase 4.4: Virtual number offerings endpoint stays read-only and separates static reference countries from Firestore offerings', async () => {
  const db = createMemoryFirestore();
  seedGovernanceData(db);

  await withServer(makeTestApp(db), async (base) => {
    const auth = { Authorization: 'Bearer admin-token' };

    // Empty collection returns items: [] with ZERO fabricated live offerings
    const emptyRes = await fetch(`${base}/api/v1/admin/virtual-number-offerings`, {
      headers: auth,
    });
    assert.equal(emptyRes.status, 200);
    const empty = (await emptyRes.json()) as AdminVirtualNumberOfferingsResponse;
    assert.equal(empty.items.length, 0);
    assert.equal(empty.totalMatched, 0);
    assert.equal(empty.moderationSupport.readSupported, true);
    assert.equal(empty.moderationSupport.writeWorkflowSupported, false);
    assert.equal(empty.referenceSummary.totalReferenceCountries, VIRTUAL_NUMBER_COUNTRIES.length);
    assert.equal(empty.referenceSummary.demoSeedCorridorCount, DEMO_SEED_CORRIDOR_ISO_CODES.size);
    assert.equal(
      empty.referenceSummary.pendingIntegrationCountryCount,
      VIRTUAL_NUMBER_COUNTRIES.length - DEMO_SEED_CORRIDOR_ISO_CODES.size,
    );

    // Seed actual Firestore offering document -> returned accurately with supplier display name
    db.store.set('virtualNumberOfferings/vno-ng-wa', {
      offeringId: 'vno-ng-wa',
      supplierId: 'sup-approved',
      isoCode: 'NG',
      countryName: 'Nigeria',
      serviceCode: 'whatsapp',
      numberType: 'one_time_otp',
      availabilityStatus: 'available_sandbox',
      supplierCostKobo: 120000,
      suggestedSellingPriceKobo: 180000,
      estimatedFulfilmentTime: 'Under 2 mins',
      isDemoData: true,
      status: 'pending_approval',
      createdAt: '2026-12-16T08:00:00.000Z',
      updatedAt: '2026-12-16T09:00:00.000Z',
    });

    const filledRes = await fetch(
      `${base}/api/v1/admin/virtual-number-offerings?status=pending_approval&q=whatsapp`,
      { headers: auth },
    );
    assert.equal(filledRes.status, 200);
    const filled = (await filledRes.json()) as AdminVirtualNumberOfferingsResponse;
    assert.equal(filled.items.length, 1);
    assert.equal(filled.items[0].offeringId, 'vno-ng-wa');
    assert.equal(filled.items[0].supplierDisplayName, 'Telco Direct Nigeria');
    assert.equal(filled.items[0].isDemoData, true);
  });
});

test('Phase 4.4: Admin routes, sidebar links, platform fee, and Starter/Pro pricing invariants remain intact', () => {
  const suppliersRoute = matchAppRoute('/admin/suppliers');
  assert.ok(suppliersRoute);
  assert.equal(suppliersRoute.environment, 'admin');
  assert.equal(suppliersRoute.robots, 'noindex, nofollow');

  const productsRoute = matchAppRoute('/admin/products');
  assert.ok(productsRoute);
  assert.equal(productsRoute.environment, 'admin');
  assert.equal(productsRoute.robots, 'noindex, nofollow');

  const suppliersNav = findAdminNavItem('suppliers');
  assert.ok(suppliersNav);
  assert.equal(suppliersNav.route, '/admin/suppliers');
  assert.equal(suppliersNav.availability, 'live');

  const productsNav = findAdminNavItem('products');
  assert.ok(productsNav);
  assert.equal(productsNav.route, '/admin/products');
  assert.equal(productsNav.availability, 'live');

  assert.equal(DEFAULT_PLATFORM_FEE_BPS, 250);
  const starter = getPlanPricingKobo('starter', 'monthly');
  const starterIntro = getPlanPricingKobo('starter', 'monthly', { introPromoEligible: true });
  const pro = getPlanPricingKobo('pro', 'monthly');
  const proIntro = getPlanPricingKobo('pro', 'monthly', { introPromoEligible: true });
  assert.equal(INTRO_MONTHLY_DISCOUNT_PERCENT, 15);
  assert.equal(starter.amountKobo, 500000);
  assert.equal(starterIntro.amountKobo, 425000);
  assert.equal(pro.amountKobo, 1800000);
  assert.equal(proIntro.amountKobo, 1530000);
});
