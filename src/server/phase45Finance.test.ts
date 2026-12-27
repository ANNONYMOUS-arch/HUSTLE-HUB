import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import { matchAppRoute } from '../lib/router.ts';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import { getPlanPricingKobo, INTRO_MONTHLY_DISCOUNT_PERCENT } from '../lib/payments.ts';
import { findAdminNavItem } from '../components/admin/navigation/adminNavConfig.ts';
import {
  computeAdminFinanceOverview,
  maskAccountHolderName,
  maskPayoutAccountNumber,
  type AdminFinanceOverviewResponse,
  type AdminFinanceTransactionDetailResponse,
  type AdminFinanceTransactionsListResponse,
  type AdminWalletDetailResponse,
  type AdminWalletsListResponse,
  type AdminWithdrawalDetailResponse,
  type AdminWithdrawalsListResponse,
} from '../lib/adminFinance.ts';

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
        uid: 'res-1',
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

function seedBaseAdmin(db: ReturnType<typeof createMemoryFirestore>) {
  db.store.set('admins/admin-1', {
    uid: 'admin-1',
    grantedAt: '2026-12-01T00:00:00.000Z',
  });
}

function seedFinancialFixture(db: ReturnType<typeof createMemoryFirestore>) {
  seedBaseAdmin(db);

  db.store.set('users/res-1', {
    uid: 'res-1',
    fullName: 'Amina Bello',
    email: 'amina@example.com',
    role: 'reseller',
  });
  db.store.set('users/res-2', {
    uid: 'res-2',
    fullName: 'Chidi Okafor',
    email: 'chidi@example.com',
    role: 'reseller',
  });
  db.store.set('stores/res-1', {
    uid: 'res-1',
    storeName: 'Amina Digital',
  });
  db.store.set('stores/res-2', {
    uid: 'res-2',
    storeName: 'Chidi Hub',
  });

  // Order 1: Option A split fee snapshot (paid, settled via ledger)
  db.store.set('orders/ord_1', {
    orderId: 'ord_1',
    resellerId: 'res-1',
    storeName: 'Amina Digital',
    paymentReference: 'HH-ORD-1001',
    orderStatus: 'fulfilled',
    paymentStatus: 'paid',
    totalAmountKobo: 300_000, // ₦3,000
    totalCostKobo: 200_000, // ₦2,000
    platformFeeKobo: 7_500, // ₦75 (2.5%)
    gatewayFeeKobo: 14_500, // ₦145 (1.5% + ₦100 est.)
    gatewayFeeEstimated: true,
    totalFeesKobo: 22_000,
    feeKobo: 22_000,
    resellerEarningsKobo: 78_000,
    createdAt: '2026-12-10T10:00:00.000Z',
  });

  // Order 2: Legacy single-fee snapshot (must NOT be recalculated!)
  db.store.set('orders/ord_legacy', {
    orderId: 'ord_legacy',
    resellerId: 'res-1',
    storeName: 'Amina Digital',
    paymentReference: 'LEG-0001',
    orderStatus: 'fulfilled',
    paymentStatus: 'paid',
    totalAmountKobo: 500_000, // ₦5,000
    totalCostKobo: 350_000,
    feeKobo: 12_500, // single legacy fee field (no platformFeeKobo / gatewayFeeKobo)
    resellerEarningsKobo: 137_500,
    createdAt: '2026-12-08T09:00:00.000Z',
  });

  // Order 3: Pending payment (must NOT count as revenue)
  db.store.set('orders/ord_pending', {
    orderId: 'ord_pending',
    resellerId: 'res-1',
    storeName: 'Amina Digital',
    paymentReference: 'HH-ORD-PEND',
    orderStatus: 'pending_payment',
    paymentStatus: 'pending',
    totalAmountKobo: 400_000,
    totalCostKobo: 250_000,
    createdAt: '2026-12-12T12:00:00.000Z',
  });

  // Order 4: Failed order (must NOT count as revenue)
  db.store.set('orders/ord_failed', {
    orderId: 'ord_failed',
    resellerId: 'res-2',
    storeName: 'Chidi Hub',
    paymentReference: 'HH-ORD-FAIL',
    orderStatus: 'failed',
    paymentStatus: 'failed',
    totalAmountKobo: 250_000,
    totalCostKobo: 150_000,
    createdAt: '2026-12-13T12:00:00.000Z',
  });

  // Subscription payments (with sensitive fields that MUST be stripped)
  db.store.set('subscriptionPayments/sub_ok', {
    uid: 'res-1',
    reference: 'SUB-OK-001',
    planId: 'starter',
    amountKobo: 500_000, // ₦5,000
    status: 'successful',
    provider: 'paystack',
    liveChargeExecuted: false,
    serverProof: 'SUPER_SECRET_PROOF',
    idempotencyKey: 'idem_sub_secret_1',
    verifiedAt: '2026-12-10T08:00:00.000Z',
    createdAt: '2026-12-10T07:55:00.000Z',
  });
  db.store.set('subscriptionPayments/sub_pend', {
    uid: 'res-2',
    reference: 'SUB-PEND-002',
    planId: 'pro',
    amountKobo: 1_800_000, // ₦18,000 (pending -> excluded from revenue!)
    status: 'pending',
    provider: 'paystack',
    createdAt: '2026-12-11T08:00:00.000Z',
  });
  db.store.set('subscriptionPayments/sub_fail', {
    uid: 'res-2',
    reference: 'SUB-FAIL-003',
    planId: 'pro',
    amountKobo: 1_800_000,
    status: 'failed',
    provider: 'paystack',
    createdAt: '2026-12-12T08:00:00.000Z',
  });
  db.store.set('subscriptionPayments/sub_exp', {
    uid: 'res-2',
    reference: 'SUB-EXP-004',
    planId: 'starter',
    amountKobo: 425_000,
    status: 'expired',
    provider: 'paystack',
    createdAt: '2026-12-13T08:00:00.000Z',
  });

  // Ledger transactions for res-1 (balanced double-entry)
  db.store.set('ledgerTransactions/ltx_pay_1', {
    transactionId: 'ltx_pay_1',
    resellerId: 'res-1',
    actorUid: 'system',
    category: 'customer_payment',
    description: 'Order payment clearing for ord_1',
    orderId: 'ord_1',
    withdrawalId: '',
    posted: true,
    totalDebitKobo: 300_000,
    totalCreditKobo: 300_000,
    entries: [
      { accountCode: 'customer_clearing', direction: 'debit', amountKobo: 300_000, memo: 'pay' },
      { accountCode: 'supplier_payable', direction: 'credit', amountKobo: 200_000, memo: 'cost' },
      { accountCode: 'platform_fee_revenue', direction: 'credit', amountKobo: 7_500, memo: 'pfee' },
      { accountCode: 'payment_processing_fee', direction: 'credit', amountKobo: 14_500, memo: 'gfee' },
      { accountCode: 'reseller_pending_earnings', direction: 'credit', amountKobo: 78_000, memo: 'margin' },
    ],
    occurredAt: '2026-12-10T10:01:00.000Z',
    createdAt: '2026-12-10T10:01:00.000Z',
  });
  db.store.set('ledgerTransactions/ltx_rel_1', {
    transactionId: 'ltx_rel_1',
    resellerId: 'res-1',
    actorUid: 'system',
    category: 'settlement_release',
    description: 'Release earnings for ord_1',
    orderId: 'ord_1',
    withdrawalId: '',
    posted: true,
    totalDebitKobo: 78_000,
    totalCreditKobo: 78_000,
    entries: [
      { accountCode: 'reseller_pending_earnings', direction: 'debit', amountKobo: 78_000, memo: 'rel' },
      { accountCode: 'reseller_available_balance', direction: 'credit', amountKobo: 78_000, memo: 'avail' },
    ],
    occurredAt: '2026-12-10T11:00:00.000Z',
    createdAt: '2026-12-10T11:00:00.000Z',
  });
  // Manual adjustment entry (SHOULD appear in default 'all' transactions view)
  db.store.set('ledgerTransactions/ltx_adj_1', {
    transactionId: 'ltx_adj_1',
    resellerId: 'res-1',
    actorUid: 'admin-1',
    category: 'adjustment',
    description: 'Sandbox manual reconciliation credit',
    orderId: '',
    withdrawalId: '',
    posted: true,
    totalDebitKobo: 10_000,
    totalCreditKobo: 10_000,
    entries: [
      { accountCode: 'ledger_adjustment_pool', direction: 'debit', amountKobo: 10_000, memo: 'adj' },
      { accountCode: 'reseller_available_balance', direction: 'credit', amountKobo: 10_000, memo: 'adj' },
    ],
    occurredAt: '2026-12-11T10:00:00.000Z',
    createdAt: '2026-12-11T10:00:00.000Z',
  });
  // Negative deficit ledger entry for res-2 (so reconciliation flags error without auto-fixing)
  db.store.set('ledgerTransactions/ltx_def_2', {
    transactionId: 'ltx_def_2',
    resellerId: 'res-2',
    actorUid: 'system',
    category: 'withdrawal_reservation',
    description: 'Over-reserved withdrawal',
    orderId: '',
    withdrawalId: 'wd_missing',
    posted: true,
    totalDebitKobo: 50_000,
    totalCreditKobo: 50_000,
    entries: [
      { accountCode: 'reseller_available_balance', direction: 'debit', amountKobo: 50_000, memo: 'resv' },
      { accountCode: 'reseller_withdrawal_reserved', direction: 'credit', amountKobo: 50_000, memo: 'resv' },
    ],
    occurredAt: '2026-12-12T10:00:00.000Z',
    createdAt: '2026-12-12T10:00:00.000Z',
  });

  // Withdrawal & bank account with raw unmasked fields that MUST be masked/omitted
  db.store.set('bankAccounts/bank_1', {
    accountId: 'bank_1',
    uid: 'res-1',
    bankName: 'GTBank',
    bankCode: '058',
    accountHolderName: 'Bello Treasury Account',
    maskedAccountNumber: '0123456789',
    last4: '6789',
    accountFingerprint: 'SUPER_SECRET_FINGERPRINT',
    verificationStatus: 'verified',
    isDefault: true,
  });
  db.store.set('ledgerTransactions/ltx_wd_1', {
    transactionId: 'ltx_wd_1',
    resellerId: 'res-1',
    actorUid: 'res-1',
    category: 'withdrawal_reservation',
    description: 'Reserve balance for withdrawal wd_1',
    orderId: '',
    withdrawalId: 'wd_1',
    posted: true,
    totalDebitKobo: 30_000,
    totalCreditKobo: 30_000,
    entries: [
      { accountCode: 'reseller_available_balance', direction: 'debit', amountKobo: 30_000, memo: 'resv' },
      { accountCode: 'reseller_withdrawal_reserved', direction: 'credit', amountKobo: 30_000, memo: 'resv' },
    ],
    occurredAt: '2026-12-14T09:00:05.000Z',
    createdAt: '2026-12-14T09:00:05.000Z',
  });
  db.store.set('withdrawals/wd_1', {
    withdrawalId: 'wd_1',
    resellerId: 'res-1',
    bankAccountId: 'bank_1',
    bankName: 'GTBank',
    bankCode: '058',
    accountHolderName: 'Bello Treasury Account',
    maskedAccountNumber: '0123456789',
    grossAmountKobo: 30_000,
    feeKobo: 1_000,
    netPayoutKobo: 29_000,
    status: 'pending_review',
    idempotencyKey: 'wd_idem_secret_99',
    requestedAt: '2026-12-14T09:00:00.000Z',
    updatedAt: '2026-12-14T09:30:00.000Z',
    reservationTransactionId: 'ltx_wd_1',
  });
  db.store.set('withdrawals/wd_done', {
    withdrawalId: 'wd_done',
    resellerId: 'res-1',
    bankAccountId: 'bank_1',
    bankName: 'GTBank',
    bankCode: '058',
    accountHolderName: 'Amina Bello',
    maskedAccountNumber: '******6789',
    grossAmountKobo: 20_000,
    feeKobo: 0,
    netPayoutKobo: 20_000,
    status: 'completed',
    requestedAt: '2026-12-11T15:00:00.000Z',
    updatedAt: '2026-12-11T16:00:00.000Z',
  });

  // Refund request
  db.store.set('refunds/ref_1', {
    refundId: 'ref_1',
    orderId: 'ord_1',
    resellerId: 'res-1',
    refundAmountKobo: 15_000,
    refundStatus: 'requested',
    createdAt: '2026-12-14T11:00:00.000Z',
  });
}

test('Phase 4.5 routes, nav links, and pricing/fee invariants are preserved', () => {
  for (const path of [
    '/admin/finance',
    '/admin/transactions',
    '/admin/wallets',
    '/admin/withdrawals',
  ]) {
    const matched = matchAppRoute(path);
    assert.ok(matched, `Expected route match for ${path}`);
    assert.equal(matched.environment, 'admin');
    assert.equal(matched.robots, 'noindex, nofollow');
  }

  assert.equal(findAdminNavItem('finance')?.route, '/admin/finance');
  assert.equal(findAdminNavItem('transactions')?.route, '/admin/transactions');
  assert.equal(findAdminNavItem('wallets')?.route, '/admin/wallets');
  assert.equal(findAdminNavItem('withdrawals')?.route, '/admin/withdrawals');

  assert.equal(DEFAULT_PLATFORM_FEE_BPS, 250);
  assert.equal(INTRO_MONTHLY_DISCOUNT_PERCENT, 15);
  assert.equal(getPlanPricingKobo('starter', 'monthly').amountKobo, 500_000);
  assert.equal(
    getPlanPricingKobo('starter', 'monthly', { introPromoEligible: true }).amountKobo,
    425_000,
  );
  assert.equal(getPlanPricingKobo('pro', 'monthly').amountKobo, 1_800_000);
  assert.equal(
    getPlanPricingKobo('pro', 'monthly', { introPromoEligible: true }).amountKobo,
    1_530_000,
  );
});

test('Phase 4.5 masking helpers strictly mask names and account numbers', () => {
  assert.equal(maskPayoutAccountNumber('0123456789'), '••••••6789');
  assert.equal(maskPayoutAccountNumber('******1234'), '••••••1234');
  assert.equal(maskPayoutAccountNumber(''), '••••');
  assert.equal(maskAccountHolderName('Amina Bello'), 'A*** B***');
  assert.equal(maskAccountHolderName('A'), '*');
  assert.equal(maskAccountHolderName(''), '—');
});

test('Phase 4.5 RBAC rejects unauthenticated, revoked, unverified admin, and non-admin requests', async () => {
  const db = createMemoryFirestore();
  seedFinancialFixture(db);
  const app = makeTestApp(db);

  const endpoints = [
    '/api/v1/admin/finance/overview',
    '/api/v1/admin/finance/transactions',
    '/api/v1/admin/finance/transactions/order/ord_1',
    '/api/v1/admin/finance/wallets',
    '/api/v1/admin/finance/wallets/res-1',
    '/api/v1/admin/finance/withdrawals',
    '/api/v1/admin/finance/withdrawals/wd_1',
  ];

  await withServer(app, async (baseUrl) => {
    for (const path of endpoints) {
      const noAuth = await fetch(`${baseUrl}${path}`);
      assert.equal(noAuth.status, 401, `Expected 401 unauth for ${path}`);

      const revoked = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: 'Bearer revoked-token' },
      });
      assert.equal(revoked.status, 401, `Expected 401 revoked for ${path}`);

      const unverified = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: 'Bearer unverified-admin' },
      });
      assert.equal(unverified.status, 403, `Expected 403 unverified admin for ${path}`);

      const reseller = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: 'Bearer user-token' },
      });
      assert.equal(reseller.status, 403, `Expected 403 reseller for ${path}`);
    }
  });
});

test('Phase 4.5 overview returns zeros on empty DB and strictly separates revenue on populated DB', async () => {
  const emptyDb = createMemoryFirestore();
  seedBaseAdmin(emptyDb);
  const emptyApp = makeTestApp(emptyDb);

  await withServer(emptyApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/admin/finance/overview`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AdminFinanceOverviewResponse;
    assert.equal(body.environment, 'sandbox');
    assert.equal(body.livePaymentsEnabled, false);
    assert.equal(body.platformFeeRateBps, 250);
    assert.equal(body.metrics.combinedPlatformRevenueKobo, 0);
    assert.equal(body.metrics.recordedOrderPaymentVolumeKobo, 0);
    assert.equal(body.charts.dailyFinancialTrend.length, 0);
    assert.equal(body.recentActivity.length, 0);
    assert.ok(body.unavailableMetrics.length >= 3);
  });

  const db = createMemoryFirestore();
  seedFinancialFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/admin/finance/overview`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AdminFinanceOverviewResponse;

    // Platform revenue = ₦5,000 successful subscription + ₦75 ledger platform fee (pending/failed/expired excluded!)
    assert.equal(body.metrics.subscriptionRevenueKobo, 500_000);
    assert.equal(body.metrics.subscriptionSuccessfulCount, 1);
    assert.equal(body.metrics.subscriptionPendingCount, 1);
    assert.equal(body.metrics.subscriptionFailedCount, 1);
    assert.equal(body.metrics.subscriptionExpiredCount, 1);
    assert.equal(body.metrics.recordedPlatformFeesKobo, 7_500);
    assert.equal(body.metrics.combinedPlatformRevenueKobo, 507_500);

    // Gross order volume & reseller earnings kept strictly separate
    assert.equal(body.metrics.recordedOrderPaymentVolumeKobo, 300_000);
    assert.equal(body.metrics.recordedOrderCount, 1);
    assert.equal(body.metrics.recordedGatewayFeesKobo, 14_500);
    assert.equal(body.metrics.gatewayFeesAreEstimated, true);
    assert.equal(body.metrics.recordedResellerEarningsKobo, 78_000);
    assert.equal(body.metrics.pendingOrdersCount, 1);
    assert.equal(body.metrics.failedOrdersCount, 1);

    // Withdrawals
    assert.equal(body.metrics.pendingWithdrawalsCount, 1);
    assert.equal(body.metrics.pendingWithdrawalsKobo, 30_000);
    assert.equal(body.metrics.completedWithdrawalsCount, 1);
    assert.equal(body.metrics.completedWithdrawalsKobo, 20_000);

    // Date filter validation
    const badDate = await fetch(`${baseUrl}/api/v1/admin/finance/overview?from=not-a-date`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(badDate.status, 400);

    const reversedRange = await fetch(
      `${baseUrl}/api/v1/admin/finance/overview?from=2026-12-20&to=2026-12-10`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(reversedRange.status, 400);

    // Filtered date range excludes Dec 10 records
    const filtered = await fetch(
      `${baseUrl}/api/v1/admin/finance/overview?from=2026-12-14&to=2026-12-14`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(filtered.status, 200);
    const filteredBody = (await filtered.json()) as AdminFinanceOverviewResponse;
    assert.equal(filteredBody.metrics.combinedPlatformRevenueKobo, 0);
    assert.equal(filteredBody.metrics.pendingWithdrawalsCount, 1);
  });
});

test('Phase 4.5 transactions directory de-duplicates mirrors, preserves legacy fee snapshots, paginates, and strips secrets', async () => {
  const db = createMemoryFirestore();
  seedFinancialFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    // Default 'all' view excludes customer_payment / settlement_release / withdrawal_reservation ledger mirrors
    const allRes = await fetch(`${baseUrl}/api/v1/admin/finance/transactions?limit=50`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(allRes.status, 200);
    const allBody = (await allRes.json()) as AdminFinanceTransactionsListResponse;
    assert.equal(allBody.readOnly, true);

    const ledgerRowsInAll = allBody.items.filter((r) => r.sourceType === 'ledger_entry');
    assert.equal(ledgerRowsInAll.length, 1);
    assert.equal(ledgerRowsInAll[0].id, 'ltx_adj_1');

    // Legacy order preserves single-fee snapshot without recalculating Option A split
    const legacyRow = allBody.items.find((r) => r.id === 'ord_legacy');
    assert.ok(legacyRow);
    assert.equal(legacyRow.feeSnapshotMode, 'legacy_single_fee');
    assert.equal(legacyRow.recordedPlatformFeeKobo, null);
    assert.equal(legacyRow.recordedGatewayFeeKobo, null);

    // Option A order exposes frozen fee snapshot
    const splitRow = allBody.items.find((r) => r.id === 'ord_1');
    assert.ok(splitRow);
    assert.equal(splitRow.feeSnapshotMode, 'option_a_split');
    assert.equal(splitRow.recordedPlatformFeeKobo, 7_500);
    assert.equal(splitRow.recordedGatewayFeeKobo, 14_500);
    assert.equal(splitRow.gatewayFeeEstimated, true);

    // Explicit ledger_entry filter exposes all 5 raw ledger records
    const rawLedgerRes = await fetch(
      `${baseUrl}/api/v1/admin/finance/transactions?sourceType=ledger_entry&limit=50`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(rawLedgerRes.status, 200);
    const rawLedgerBody = (await rawLedgerRes.json()) as AdminFinanceTransactionsListResponse;
    assert.equal(rawLedgerBody.items.length, 5);

    // Pagination + invalid cursor
    const page1Res = await fetch(`${baseUrl}/api/v1/admin/finance/transactions?limit=3`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as AdminFinanceTransactionsListResponse;
    assert.equal(page1.items.length, 3);
    assert.ok(page1.nextCursor);

    const page2Res = await fetch(
      `${baseUrl}/api/v1/admin/finance/transactions?limit=3&cursor=${encodeURIComponent(page1.nextCursor)}`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(page2Res.status, 200);
    const page2 = (await page2Res.json()) as AdminFinanceTransactionsListResponse;
    assert.ok(page2.items.length > 0);
    assert.notEqual(page2.items[0].id, page1.items[0].id);

    const badCursor = await fetch(`${baseUrl}/api/v1/admin/finance/transactions?cursor=not-valid`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(badCursor.status, 400);

    // Detail endpoint strips serverProof and idempotencyKey
    const subDetailRes = await fetch(
      `${baseUrl}/api/v1/admin/finance/transactions/subscription_payment/sub_ok`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(subDetailRes.status, 200);
    const subDetailText = await subDetailRes.text();
    assert.ok(!subDetailText.includes('SUPER_SECRET_PROOF'));
    assert.ok(!subDetailText.includes('idem_sub_secret_1'));

    const ordDetailRes = await fetch(
      `${baseUrl}/api/v1/admin/finance/transactions/order/ord_1`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(ordDetailRes.status, 200);
    const ordDetail = (await ordDetailRes.json()) as AdminFinanceTransactionDetailResponse;
    assert.equal(ordDetail.readOnly, true);
    assert.equal(ordDetail.linkedLedgerTransactions.length, 2);
  });
});

test('Phase 4.5 wallets directory derives balances from ledger and surfaces discrepancies without mutation', async () => {
  const db = createMemoryFirestore();
  seedFinancialFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/admin/finance/wallets`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AdminWalletsListResponse;
    assert.equal(body.readOnly, true);
    assert.ok(body.dataModelNote.toLowerCase().includes('ledger'));

    const res1 = body.items.find((w) => w.resellerId === 'res-1');
    assert.ok(res1);
    assert.equal(res1.walletType, 'reseller_ledger_derived');
    assert.equal(res1.availableBalanceKobo, 58_000); // 78,000 released + 10,000 adjustment - 30,000 reserved
    assert.equal(res1.reservedForWithdrawalKobo, 30_000);

    const res2 = body.items.find((w) => w.resellerId === 'res-2');
    assert.ok(res2);
    assert.equal(res2.walletStatus, 'negative_deficit');
    assert.ok(res2.reconciliationErrorCount > 0);

    // Filter discrepancies only
    const discRes = await fetch(`${baseUrl}/api/v1/admin/finance/wallets?discrepancyOnly=true`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(discRes.status, 200);
    const discBody = (await discRes.json()) as AdminWalletsListResponse;
    assert.ok(discBody.items.some((w) => w.resellerId === 'res-2'));

    // Detail returns raw negative balance + reconciliation report (no auto-fix)
    const detailRes = await fetch(`${baseUrl}/api/v1/admin/finance/wallets/res-2`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as AdminWalletDetailResponse;
    assert.equal(detail.readOnly, true);
    assert.equal(detail.reconciliation.rawAccountBalancesKobo.availableBalanceKobo, -50_000);
    assert.ok(detail.reconciliation.discrepancies.length > 0);

    const missing = await fetch(`${baseUrl}/api/v1/admin/finance/wallets/unknown-reseller`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(missing.status, 404);
  });
});

test('Phase 4.5 withdrawals directory strictly masks payout info, omits secrets, and marks processingDate unavailable', async () => {
  const db = createMemoryFirestore();
  seedFinancialFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/v1/admin/finance/withdrawals?status=pending_review`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(listRes.status, 200);
    const listText = await listRes.text();
    assert.ok(!listText.includes('0123456789'), 'Raw account number must be masked');
    assert.ok(!listText.includes('Bello Treasury Account'), 'Account holder name must be masked');
    assert.ok(!listText.includes('wd_idem_secret_99'), 'idempotencyKey must be omitted');

    const listBody = JSON.parse(listText) as AdminWithdrawalsListResponse;
    assert.equal(listBody.readOnly, true);
    assert.equal(listBody.items.length, 1);
    assert.equal(listBody.items[0].maskedAccountNumber, '••••••6789');
    assert.equal(listBody.items[0].maskedAccountHolderName, 'B*** T*** A***');
    assert.equal(listBody.items[0].processingDate, null);

    const detailRes = await fetch(`${baseUrl}/api/v1/admin/finance/withdrawals/wd_1`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(detailRes.status, 200);
    const detailText = await detailRes.text();
    assert.ok(!detailText.includes('0123456789'));
    assert.ok(!detailText.includes('Bello Treasury Account'));
    assert.ok(!detailText.includes('SUPER_SECRET_FINGERPRINT'));
    assert.ok(!detailText.includes('wd_idem_secret_99'));

    const detail = JSON.parse(detailText) as AdminWithdrawalDetailResponse;
    assert.equal(detail.readOnly, true);
    assert.equal(detail.withdrawal.processingDate, null);
    assert.equal(detail.linkedBankAccount?.maskedAccountNumber, '••••••6789');
    assert.equal(detail.linkedBankAccount?.maskedAccountHolderName, 'B*** T*** A***');
    assert.equal(detail.linkedLedgerTransactions.length, 1);
  });
});

test('Phase 4.5 overview reports truncatedSources cleanly when scan cap is reached', () => {
  const overview = computeAdminFinanceOverview({
    orders: [],
    subscriptionPayments: [],
    ledgerTransactions: [],
    withdrawals: [],
    refunds: [],
    userMap: new Map(),
    scanCapPerCollection: 500,
    truncatedSources: ['orders', 'ledgerTransactions'],
  });
  assert.equal(overview.meta.truncated, true);
  assert.deepEqual(overview.meta.truncatedSources, ['orders', 'ledgerTransactions']);
  assert.equal(overview.meta.scanCapPerCollection, 500);
});
