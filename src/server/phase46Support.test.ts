import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import { matchAppRoute } from '../lib/router.ts';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import { getPlanPricingKobo, INTRO_MONTHLY_DISCOUNT_PERCENT } from '../lib/payments.ts';
import {
  CONTACT_REQUEST_CATEGORIES,
  OFFICIAL_CONTACT_EMAIL,
} from '../data/legalPolicies.ts';
import { findAdminNavItem } from '../components/admin/navigation/adminNavConfig.ts';
import {
  buildAdminSupportOverview,
  type AdminSupportOverviewResponse,
} from '../lib/adminSupport.ts';

function createMemoryFirestore(): FirestoreClient & {
  store: Map<string, Record<string, unknown>>;
  writeCount: () => number;
} {
  const store = new Map<string, Record<string, unknown>>();
  let seq = 0;
  let writesCount = 0;

  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const applyWrite = (w: FirestoreCommitWrite) => {
    writesCount += 1;
    const nowIso = new Date().toISOString();
    if (w.type === 'delete') {
      store.delete(w.docPath);
      return;
    }
    const existing = store.get(w.docPath);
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
    writeCount: () => writesCount,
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

function seedFixture(db: ReturnType<typeof createMemoryFirestore>) {
  db.store.set('admins/admin-1', {
    uid: 'admin-1',
    grantedAt: '2026-12-01T00:00:00.000Z',
  });
  // Separate operational queues
  db.store.set('refunds/ref_open_1', {
    refundId: 'ref_open_1',
    orderId: 'ord_1',
    resellerId: 'res-1',
    refundAmountKobo: 15_000,
    refundStatus: 'requested',
  });
  db.store.set('refunds/ref_open_2', {
    refundId: 'ref_open_2',
    orderId: 'ord_2',
    resellerId: 'res-1',
    refundAmountKobo: 20_000,
    refundStatus: 'requested',
  });
  db.store.set('refunds/ref_done', {
    refundId: 'ref_done',
    orderId: 'ord_3',
    resellerId: 'res-1',
    refundAmountKobo: 10_000,
    refundStatus: 'approved_recorded',
  });
  db.store.set('suppliers/sup_pend', {
    supplierId: 'sup_pend',
    businessName: 'Lagos Test Supply',
    approvalStatus: 'pending_review',
    contactEmail: 'secret-supplier@example.com',
  });
  db.store.set('suppliers/sup_ok', {
    supplierId: 'sup_ok',
    businessName: 'Approved Supply',
    approvalStatus: 'approved',
  });
  // Unrelated sensitive records that MUST NOT leak or change
  db.store.set('bankAccounts/bank_1', {
    accountId: 'bank_1',
    uid: 'res-1',
    maskedAccountNumber: '0123456789',
    accountFingerprint: 'SECRET_FINGERPRINT_123',
  });
  db.store.set('subscriptionPayments/sub_1', {
    uid: 'res-1',
    serverProof: 'SECRET_SERVER_PROOF_456',
    status: 'successful',
  });
  db.store.set('withdrawals/wd_1', {
    withdrawalId: 'wd_1',
    idempotencyKey: 'SECRET_WD_IDEM_789',
    status: 'pending_review',
  });
}

test('Phase 4.6 route, sidebar nav link, and pricing/fee invariants remain intact', () => {
  const matched = matchAppRoute('/admin/support');
  assert.ok(matched);
  assert.equal(matched.environment, 'admin');
  assert.equal(matched.robots, 'noindex, nofollow');
  assert.equal(findAdminNavItem('support')?.route, '/admin/support');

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

test('Phase 4.6 /api/v1/admin/support/overview enforces strict auth and admin RBAC', async () => {
  const db = createMemoryFirestore();
  seedFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    const noAuth = await fetch(`${baseUrl}/api/v1/admin/support/overview`);
    assert.equal(noAuth.status, 401);

    const revoked = await fetch(`${baseUrl}/api/v1/admin/support/overview`, {
      headers: { Authorization: 'Bearer revoked-token' },
    });
    assert.equal(revoked.status, 401);

    const unverified = await fetch(`${baseUrl}/api/v1/admin/support/overview`, {
      headers: { Authorization: 'Bearer unverified-admin' },
    });
    assert.equal(unverified.status, 403);

    const reseller = await fetch(`${baseUrl}/api/v1/admin/support/overview`, {
      headers: { Authorization: 'Bearer user-token' },
    });
    assert.equal(reseller.status, 403);
  });
});

test('Phase 4.6 overview accurately discloses missing ticket system, counts separate queues without writes, and leaks no secrets', async () => {
  const db = createMemoryFirestore();
  seedFixture(db);
  const app = makeTestApp(db);

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/admin/support/overview`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(res.status, 200);

    const rawText = await res.text();
    assert.ok(!rawText.includes('SECRET_FINGERPRINT_123'));
    assert.ok(!rawText.includes('SECRET_SERVER_PROOF_456'));
    assert.ok(!rawText.includes('SECRET_WD_IDEM_789'));
    assert.ok(!rawText.includes('secret-supplier@example.com'));
    assert.ok(!rawText.includes('0123456789'));

    const body = JSON.parse(rawText) as AdminSupportOverviewResponse;
    assert.equal(body.environment, 'sandbox');
    assert.equal(body.readOnly, true);
    assert.equal(body.ticketSystemAvailable, false);
    assert.equal(body.meta.firestoreRulesModified, false);
    assert.equal(body.meta.newCollectionsCreated, false);

    // No fabricated ticket metrics or rows
    assert.equal(body.metrics.openTickets, null);
    assert.equal(body.metrics.awaitingCustomerReply, null);
    assert.equal(body.metrics.resolvedTickets, null);
    assert.equal(body.metrics.highPriorityTickets, null);
    assert.deepEqual(body.tickets, []);
    assert.deepEqual(body.recentActivity, []);

    // Official email intake metadata
    assert.equal(body.currentChannel.type, 'email_only');
    assert.equal(body.currentChannel.officialEmail, OFFICIAL_CONTACT_EMAIL);
    assert.equal(body.currentChannel.isSlaGuaranteed, false);
    assert.equal(body.currentChannel.categories.length, CONTACT_REQUEST_CATEGORIES.length);

    // Separate operational queue counts (strictly pending statuses)
    const refundsQueue = body.relatedOperationalQueues.find((q) => q.key === 'pending_refunds');
    const suppliersQueue = body.relatedOperationalQueues.find((q) => q.key === 'pending_suppliers');
    assert.equal(refundsQueue?.count, 2);
    assert.equal(suppliersQueue?.count, 1);

    // Proposed schema isolates internal notes in dedicated admin-only subcollection
    const internalNotesCol = body.proposedDataModel.find((c) =>
      c.collectionPath.includes('internalNotes'),
    );
    assert.ok(internalNotesCol);
    assert.ok(internalNotesCol.accessBoundary.toLowerCase().includes('admins only'));

    // Zero writes occurred
    assert.equal(db.writeCount(), 0);
  });
});

test('Phase 4.6 buildAdminSupportOverview surfaces truncatedSources cleanly', () => {
  const overview = buildAdminSupportOverview({
    pendingRefundsCount: 500,
    pendingRefundsTruncated: true,
    pendingSuppliersCount: 3,
    pendingSuppliersTruncated: false,
    scanCapPerCollection: 500,
  });
  assert.equal(overview.meta.truncated, true);
  assert.deepEqual(overview.meta.truncatedSources, ['refunds']);
  assert.equal(overview.relatedOperationalQueues[0].truncated, true);
  assert.equal(overview.relatedOperationalQueues[1].truncated, false);
});
