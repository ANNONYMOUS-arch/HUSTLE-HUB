import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import { matchAppRoute } from '../lib/router.ts';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import {
  getPlanPricingKobo,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  INTRO_MONTHLY_PROMO_CODE,
} from '../lib/payments.ts';
import { ALL_ADMIN_NAV_ITEMS, findAdminNavItem } from '../components/admin/navigation/adminNavConfig.ts';

function createMemoryFirestore(): FirestoreClient & {
  store: Map<string, Record<string, unknown>>;
  queriedCollections: string[];
} {
  const store = new Map<string, Record<string, unknown>>();
  const queriedCollections: string[] = [];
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
    queriedCollections,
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
      queriedCollections.push(query.collectionId);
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

test('Phase 4.3: All overview, users, subscriptions, payments, and promo endpoints deny non-admin, unverified, and revoked callers', async () => {
  const db = createMemoryFirestore();
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });
  db.store.set('users/user-1', { uid: 'user-1', role: 'reseller', email: 'amina@example.com' });

  const endpoints = [
    '/api/v1/admin/overview',
    '/api/v1/admin/users',
    '/api/v1/admin/users/user-1',
    '/api/v1/admin/subscriptions',
    '/api/v1/admin/subscriptions/user-1',
    '/api/v1/admin/subscription-payments',
    '/api/v1/admin/promo-redemptions',
  ];

  await withServer(makeTestApp(db), async (base) => {
    for (const ep of endpoints) {
      const noAuth = await fetch(`${base}${ep}`);
      assert.equal(noAuth.status, 401, `Expected 401 without token on ${ep}`);

      const revoked = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer revoked-token' },
      });
      assert.equal(revoked.status, 401, `Expected 401 for revoked token on ${ep}`);

      const unverified = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer unverified-admin' },
      });
      assert.equal(unverified.status, 403, `Expected 403 for unverified admin on ${ep}`);

      const reseller = await fetch(`${base}${ep}`, {
        headers: { Authorization: 'Bearer user-token' },
      });
      assert.equal(reseller.status, 403, `Expected 403 for reseller on ${ep}`);
    }
  });
});

test('Phase 4.3: Admin overview returns zero fake data on empty database', async () => {
  const db = createMemoryFirestore();
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });

  await withServer(makeTestApp(db), async (base) => {
    const res = await fetch(`${base}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, any>;

    // Backward-compatible keys preserved
    assert.equal(body.status, 'ok');
    assert.equal(body.adminUid, 'admin-1');
    assert.equal(body.adminAuthority, 'admin_marker');
    assert.equal(body.hasAdminMarker, true);
    assert.equal(body.environment, 'sandbox');

    // Zero invented data
    assert.equal(body.platform.totalUsers, 0);
    assert.equal(body.platform.activeSubscriptions, 0);
    assert.equal(body.platform.totalOrders, 0);
    assert.equal(body.financial.hasLedgerData, false);
    assert.equal(body.financial.recordedPlatformFeesKobo, 0);
    assert.equal(body.financial.recordedGrossVolumeKobo, 0);
    assert.equal(body.financial.sandboxSubscriptionRevenueKobo, 0);
    assert.deepEqual(body.charts.userRegistrationTrend, []);
    assert.deepEqual(body.charts.orderActivityTrend, []);
    assert.deepEqual(body.charts.subscriptionDistribution, []);
    assert.deepEqual(body.charts.platformFeeTrend, []);
    assert.deepEqual(body.recentActivity, []);
  });
});

test('Phase 4.3: Admin overview computes platform fees strictly from recorded ledgerTransactions (not gross * 2.5%)', async () => {
  const db = createMemoryFirestore();
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });

  // Seed users & stores
  db.store.set('users/u1', {
    uid: 'u1',
    fullName: 'Amina Bello',
    email: 'amina@example.com',
    role: 'reseller',
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  db.store.set('users/u2', {
    uid: 'u2',
    fullName: 'Chidi Okonkwo',
    email: 'chidi@example.com',
    role: 'reseller',
    createdAt: '2026-12-02T10:00:00.000Z',
  });
  db.store.set('stores/u1', { uid: 'u1', storeName: 'Amina Digital' });

  // Subscriptions: u1 Starter active, u2 Pro expired
  const futureIso = new Date(Date.now() + 20 * 86400000).toISOString();
  const pastIso = new Date(Date.now() - 5 * 86400000).toISOString();
  db.store.set('subscriptions/u1', {
    uid: 'u1',
    planId: 'starter',
    billingPeriod: 'monthly',
    status: 'active',
    expiresAt: futureIso,
  });
  db.store.set('subscriptions/u2', {
    uid: 'u2',
    planId: 'pro',
    billingPeriod: 'yearly',
    status: 'active',
    expiresAt: pastIso,
  });

  // Orders: 1 completed, 1 failed, 1 pending
  db.store.set('orders/ord-1', {
    orderId: 'ord-1',
    resellerId: 'u1',
    orderStatus: 'completed',
    totalAmountKobo: 1000000, // ₦10,000
    createdAt: '2026-12-03T12:00:00.000Z',
  });
  db.store.set('orders/ord-2', {
    orderId: 'ord-2',
    resellerId: 'u1',
    orderStatus: 'failed',
    totalAmountKobo: 500000,
    createdAt: '2026-12-03T14:00:00.000Z',
  });
  db.store.set('orders/ord-3', {
    orderId: 'ord-3',
    resellerId: 'u2',
    orderStatus: 'pending_payment',
    totalAmountKobo: 300000,
    createdAt: '2026-12-04T09:00:00.000Z',
  });

  // Ledger: deliberately record platform_fee_revenue = 12345 kobo (NOT 2.5% of 1000000 = 25000!)
  db.store.set('ledgerTransactions/lgr-1', {
    transactionId: 'lgr-1',
    category: 'customer_payment',
    occurredAt: '2026-12-03T12:01:00.000Z',
    entries: [
      { accountCode: 'customer_clearing', direction: 'debit', amountKobo: 1000000 },
      { accountCode: 'supplier_payable', direction: 'credit', amountKobo: 700000 },
      { accountCode: 'platform_fee_revenue', direction: 'credit', amountKobo: 12345 },
      { accountCode: 'payment_processing_fee', direction: 'credit', amountKobo: 15000 },
      { accountCode: 'reseller_pending_earnings', direction: 'credit', amountKobo: 272655 },
    ],
  });
  // Refund reversal reversing part of platform fee
  db.store.set('ledgerTransactions/lgr-2', {
    transactionId: 'lgr-2',
    category: 'refund_reversal',
    occurredAt: '2026-12-04T10:00:00.000Z',
    entries: [
      { accountCode: 'platform_fee_revenue', direction: 'debit', amountKobo: 2345 },
      { accountCode: 'reseller_available_balance', direction: 'debit', amountKobo: 10000 },
      { accountCode: 'refund_contra_revenue', direction: 'credit', amountKobo: 12345 },
    ],
  });
  // Settlement release
  db.store.set('ledgerTransactions/lgr-3', {
    transactionId: 'lgr-3',
    category: 'settlement_release',
    occurredAt: '2026-12-03T15:00:00.000Z',
    entries: [
      { accountCode: 'reseller_pending_earnings', direction: 'debit', amountKobo: 272655 },
      { accountCode: 'reseller_available_balance', direction: 'credit', amountKobo: 272655 },
    ],
  });

  // Sandbox subscription payment (reported separately)
  db.store.set('subscriptionPayments/subpay-1', {
    reference: 'subpay-1',
    uid: 'u1',
    status: 'successful',
    amountKobo: 425000,
  });

  // Operational queues
  db.store.set('refunds/ref-1', { refundStatus: 'requested', refundAmountKobo: 50000 });
  db.store.set('withdrawals/wd-1', { status: 'requested', grossAmountKobo: 150000 });
  db.store.set('suppliers/sup-1', { approvalStatus: 'pending_review' });
  db.store.set('products/prod-1', { status: 'pending_approval' });
  db.store.set('auditLogs/log-1', {
    logId: 'log-1',
    actorUid: 'admin-1',
    action: 'supplier_review',
    resourceType: 'supplier',
    resourceId: 'sup-1',
    summary: 'Reviewed supplier application',
    createdAt: '2026-12-05T10:00:00.000Z',
  });

  await withServer(makeTestApp(db), async (base) => {
    const res = await fetch(`${base}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, any>;

    assert.equal(body.platform.totalUsers, 2);
    assert.equal(body.platform.totalResellers, 2);
    assert.equal(body.platform.totalStores, 1);
    assert.equal(body.platform.activeSubscriptions, 1);
    assert.equal(body.platform.starterSubscribers, 1);
    assert.equal(body.platform.proSubscribers, 0);
    assert.equal(body.platform.totalOrders, 3);
    assert.equal(body.platform.successfulOrders, 1);
    assert.equal(body.platform.failedOrders, 1);
    assert.equal(body.platform.pendingOrders, 1);

    // Strictly ledger-derived: 12345 - 2345 = 10000 (NOT 25000 from 1000000 * 2.5%!)
    assert.equal(body.financial.recordedPlatformFeesKobo, 10000);
    assert.notEqual(body.financial.recordedPlatformFeesKobo, 25000);
    assert.equal(body.financial.actualCollectedRevenueKobo, 10000);
    assert.equal(body.financial.recordedGrossVolumeKobo, 1000000);
    assert.equal(body.financial.recordedSupplierCostsKobo, 700000);
    assert.equal(body.financial.recordedGatewayFeesKobo, 15000);
    assert.equal(body.financial.recordedResellerEarningsKobo, 262655);
    assert.equal(body.financial.sandboxSubscriptionRevenueKobo, 425000);
    assert.equal(body.financial.pendingRefundsCount, 1);
    assert.equal(body.financial.pendingRefundsKobo, 50000);
    assert.equal(body.financial.pendingWithdrawalsCount, 1);
    assert.equal(body.financial.pendingWithdrawalsKobo, 150000);

    assert.equal(body.operational.pendingSupplierApprovals, 1);
    assert.equal(body.operational.pendingProductApprovals, 1);
    assert.equal(body.operational.pendingRefunds, 1);
    assert.equal(body.operational.pendingWithdrawals, 1);
    assert.equal(body.operational.failedOrdersRequiringAttention, 1);

    // Never queries sensitive private collections
    for (const forbidden of ['withdrawalSecurity', 'bankAccounts', 'customerRecords', 'referralCodes']) {
      assert.equal(db.queriedCollections.includes(forbidden), false, `Must not query ${forbidden}`);
    }
    assert.equal(body.recentActivity.length, 1);
    assert.equal(body.charts.platformFeeTrend.length, 2);
  });
});

test('Phase 4.3: Users directory supports search, filtering, cursor pagination, invalid cursor 400, and hides sensitive PII', async () => {
  const db = createMemoryFirestore();
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });
  db.store.set('users/u1', {
    uid: 'u1',
    fullName: 'Amina Bello',
    email: 'amina@example.com',
    role: 'reseller',
    emailVerified: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  db.store.set('users/u2', {
    uid: 'u2',
    fullName: 'Tunde Ade',
    email: 'tunde@example.com',
    role: 'supplier',
    emailVerified: true,
    createdAt: '2026-12-05T10:00:00.000Z',
  });
  db.store.set('users/u3', {
    uid: 'u3',
    fullName: 'Ngozi Eze',
    email: 'ngozi@example.com',
    role: 'reseller',
    emailVerified: false,
    createdAt: '2026-12-10T10:00:00.000Z',
  });
  db.store.set('subscriptions/u1', {
    uid: 'u1',
    planId: 'pro',
    billingPeriod: 'monthly',
    status: 'active',
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
  });
  db.store.set('stores/u1', {
    uid: 'u1',
    storeName: 'Amina Hub',
    storeSlug: 'amina-hub',
    wizardStep: 7,
  });
  db.store.set('orders/ord-secret', {
    orderId: 'ord-secret',
    resellerId: 'u1',
    productName: 'MTN 5GB',
    category: 'Airtime & Data',
    orderStatus: 'completed',
    paymentStatus: 'paid',
    totalAmountKobo: 250000,
    resellerEarningsKobo: 40000,
    customerEmail: 'private-buyer@example.com',
    customerPhone: '+2348000000000',
    createdAt: '2026-12-06T10:00:00.000Z',
  });
  db.store.set('policyAcceptances/acc-1', {
    acceptanceId: 'acc-1',
    uid: 'u1',
    termsVersion: 'v1.0',
    privacyPolicyVersion: 'v1.0',
    source: 'signup_email',
    acceptedAt: '2026-12-01T10:00:00.000Z',
  });

  await withServer(makeTestApp(db), async (base) => {
    // Search
    const searchRes = await fetch(`${base}/api/v1/admin/users?q=amina`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as Record<string, any>;
    assert.equal(searchBody.items.length, 1);
    assert.equal(searchBody.items[0].uid, 'u1');
    assert.equal(searchBody.items[0].subscriptionPlan, 'pro');

    // Filter by role & plan
    const roleRes = await fetch(`${base}/api/v1/admin/users?role=supplier`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const roleBody = (await roleRes.json()) as Record<string, any>;
    assert.equal(roleBody.items.length, 1);
    assert.equal(roleBody.items[0].uid, 'u2');

    // Filter by date
    const dateRes = await fetch(
      `${base}/api/v1/admin/users?registeredFrom=2026-12-04&registeredTo=2026-12-06`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    const dateBody = (await dateRes.json()) as Record<string, any>;
    assert.equal(dateBody.items.length, 1);
    assert.equal(dateBody.items[0].uid, 'u2');

    // Pagination with valid cursor
    const page1 = await fetch(`${base}/api/v1/admin/users?limit=2`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const p1Body = (await page1.json()) as Record<string, any>;
    assert.equal(p1Body.items.length, 2);
    assert.ok(p1Body.nextCursor);
    const page2 = await fetch(`${base}/api/v1/admin/users?limit=2&cursor=${p1Body.nextCursor}`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const p2Body = (await page2.json()) as Record<string, any>;
    assert.equal(p2Body.items.length, 1);
    assert.equal(p2Body.nextCursor, null);

    // Invalid cursor rejected with 400
    const badCursor = await fetch(`${base}/api/v1/admin/users?cursor=not!!!valid`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(badCursor.status, 400);

    // Detail view omits customer contact PII
    const detailRes = await fetch(`${base}/api/v1/admin/users/u1`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(detailRes.status, 200);
    const detailText = await detailRes.text();
    assert.equal(detailText.includes('private-buyer@example.com'), false);
    assert.equal(detailText.includes('+2348000000000'), false);
    const detailBody = JSON.parse(detailText) as Record<string, any>;
    assert.equal(detailBody.store.storeName, 'Amina Hub');
    assert.equal(detailBody.orderSummary.totalOrders, 1);
    assert.equal(detailBody.policyAcceptances.length, 1);
    assert.equal(detailBody.policyAcceptances[0].termsVersion, 'v1.0');
  });
});

test('Phase 4.3: Subscriptions, payment history, and promo redemptions filter accurately and redact serverProof & emailHash', async () => {
  const db = createMemoryFirestore();
  db.store.set('admins/admin-1', { uid: 'admin-1', grantedAt: '2026-12-01T00:00:00.000Z' });
  db.store.set('users/u1', { uid: 'u1', fullName: 'Amina', email: 'amina@example.com' });
  db.store.set('users/u2', { uid: 'u2', fullName: 'Chidi', email: 'chidi@example.com' });

  db.store.set('subscriptions/u1', {
    uid: 'u1',
    planId: 'starter',
    billingPeriod: 'monthly',
    status: 'active',
    amountKobo: 425000,
    renewalAmountKobo: 500000,
    introPromoApplied: true,
    introPromoCode: INTRO_MONTHLY_PROMO_CODE,
    expiresAt: new Date(Date.now() + 20 * 86400000).toISOString(),
  });
  db.store.set('subscriptions/u2', {
    uid: 'u2',
    planId: 'pro',
    billingPeriod: 'yearly',
    status: 'cancelled',
    amountKobo: 18000000,
    cancelAtPeriodEnd: true,
    expiresAt: new Date(Date.now() - 86400000).toISOString(),
  });

  db.store.set('subscriptionPayments/pay-1', {
    reference: 'HH-SUB-TEST-1',
    uid: 'u1',
    planId: 'starter',
    billingPeriod: 'monthly',
    status: 'successful',
    amountKobo: 425000,
    serverVerified: true,
    serverProof: 'SUPER_SECRET_HMAC_PROOF_VALUE',
    idempotencyKey: 'internal-idem-key-xyz',
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  db.store.set('promoRedemptions/fm15_secret', {
    redemptionKey: 'fm15_secret',
    promoCode: INTRO_MONTHLY_PROMO_CODE,
    uid: 'u1',
    emailHash: 'deadbeefcafebabe_raw_email_hash_1234',
    planId: 'starter',
    paymentRef: 'HH-SUB-TEST-1',
    originalAmountKobo: 500000,
    discountAmountKobo: 75000,
    discountedAmountKobo: 425000,
    redeemedAt: '2026-12-01T10:00:00.000Z',
  });

  await withServer(makeTestApp(db), async (base) => {
    const starterRes = await fetch(`${base}/api/v1/admin/subscriptions?plan=starter&status=active`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const starterBody = (await starterRes.json()) as Record<string, any>;
    assert.equal(starterBody.items.length, 1);
    assert.equal(starterBody.items[0].uid, 'u1');

    const cancelledRes = await fetch(
      `${base}/api/v1/admin/subscriptions?plan=pro&status=cancelled&billingPeriod=yearly`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    const cancelledBody = (await cancelledRes.json()) as Record<string, any>;
    assert.equal(cancelledBody.items.length, 1);
    assert.equal(cancelledBody.items[0].uid, 'u2');

    // Subscription detail omits serverProof
    const subDetailRes = await fetch(`${base}/api/v1/admin/subscriptions/u1`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const subDetailText = await subDetailRes.text();
    assert.equal(subDetailRes.status, 200);
    assert.equal(subDetailText.includes('SUPER_SECRET_HMAC_PROOF_VALUE'), false);
    assert.equal(subDetailText.includes('internal-idem-key-xyz'), false);

    // Payment history omits serverProof
    const payRes = await fetch(`${base}/api/v1/admin/subscription-payments?status=successful`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const payText = await payRes.text();
    assert.equal(payRes.status, 200);
    assert.equal(payText.includes('SUPER_SECRET_HMAC_PROOF_VALUE'), false);
    assert.equal(payText.includes('internal-idem-key-xyz'), false);

    // Promo redemptions omit raw emailHash
    const promoRes = await fetch(`${base}/api/v1/admin/promo-redemptions?plan=starter`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    const promoText = await promoRes.text();
    assert.equal(promoRes.status, 200);
    assert.equal(promoText.includes('deadbeefcafebabe_raw_email_hash_1234'), false);
    const promoBody = JSON.parse(promoText) as Record<string, any>;
    assert.equal(promoBody.items.length, 1);
    assert.equal(promoBody.items[0].discountedAmountKobo, 425000);
  });
});

test('Phase 4.3: Routes, navigation config, pricing constants, and 2.5% fee remain intact', () => {
  const usersRoute = matchAppRoute('/admin/users');
  const subsRoute = matchAppRoute('/admin/subscriptions');
  assert.ok(usersRoute);
  assert.ok(subsRoute);
  assert.equal(usersRoute.environment, 'admin');
  assert.equal(usersRoute.robots, 'noindex, nofollow');
  assert.equal(subsRoute.environment, 'admin');
  assert.equal(subsRoute.robots, 'noindex, nofollow');

  const usersNav = findAdminNavItem('users');
  const subsNav = findAdminNavItem('subscriptions');
  assert.equal(usersNav.availability, 'live');
  assert.equal(usersNav.route, '/admin/users');
  assert.equal(subsNav.availability, 'live');
  assert.equal(subsNav.route, '/admin/subscriptions');
  assert.ok(ALL_ADMIN_NAV_ITEMS.length >= 10);

  // Preserve pricing & 2.5% fee invariants
  assert.equal(DEFAULT_PLATFORM_FEE_BPS, 250);
  assert.equal(INTRO_MONTHLY_DISCOUNT_PERCENT, 15);
  assert.equal(getPlanPricingKobo('starter', 'monthly').amountKobo, 500000);
  assert.equal(
    getPlanPricingKobo('starter', 'monthly', { introPromoEligible: true }).amountKobo,
    425000,
  );
  assert.equal(getPlanPricingKobo('pro', 'monthly').amountKobo, 1800000);
  assert.equal(
    getPlanPricingKobo('pro', 'monthly', { introPromoEligible: true }).amountKobo,
    1530000,
  );
});
