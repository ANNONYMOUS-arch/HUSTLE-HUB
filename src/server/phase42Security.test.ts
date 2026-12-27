import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, createServerApp } from './app.ts';
import { createTokenVerifierFromFn, type VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import { matchAppRoute } from '../lib/router.ts';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import { getPlanPricingKobo, INTRO_MONTHLY_DISCOUNT_PERCENT } from '../lib/payments.ts';
import { ALL_ADMIN_NAV_ITEMS, ADMIN_NAV_GROUPS } from '../components/admin/navigation/adminNavConfig.ts';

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
      const rows: Array<{ id: string; data: Record<string, unknown> }> = [];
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

test('Phase 4.2: Firebase token verifier enables checkRevoked=true and maps revoked/disabled tokens to 401 AUTH_TOKEN_REVOKED', async () => {
  const observedArgs: Array<{ token: string; checkRevoked: boolean | undefined }> = [];

  const validVerifier = createTokenVerifierFromFn(async (token, checkRevoked) => {
    observedArgs.push({ token, checkRevoked });
    return {
      uid: 'uid-admin-test',
      email: 'admin@example.com',
      email_verified: true,
      name: 'Admin User',
    };
  });

  const caller = await validVerifier('good-token');
  assert.equal(observedArgs.length, 1);
  assert.equal(observedArgs[0]?.checkRevoked, true);
  assert.equal(caller.uid, 'uid-admin-test');
  assert.equal(caller.emailVerified, true);
  assert.equal(caller.idToken, 'good-token');

  const revokedVerifier = createTokenVerifierFromFn(async (_token, checkRevoked) => {
    assert.equal(checkRevoked, true);
    const err = new Error('Token revoked') as Error & { code: string };
    err.code = 'auth/id-token-revoked';
    throw err;
  });

  await assert.rejects(
    () => revokedVerifier('revoked-token'),
    (err: unknown) =>
      err instanceof ApiHttpError && err.statusCode === 401 && err.code === 'AUTH_TOKEN_REVOKED',
  );

  const disabledVerifier = createTokenVerifierFromFn(async () => {
    const err = new Error('User disabled') as Error & { code: string };
    err.code = 'auth/user-disabled';
    throw err;
  });

  await assert.rejects(
    () => disabledVerifier('disabled-token'),
    (err: unknown) =>
      err instanceof ApiHttpError && err.statusCode === 401 && err.code === 'AUTH_TOKEN_REVOKED',
  );

  // End-to-end HTTP middleware check
  const db = createMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'test',
    firestoreClient: db,
    verifyToken: revokedVerifier,
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer revoked-token' },
    });
    assert.equal(res.status, 401);
    const json = (await res.json()) as { error: { code: string } };
    assert.equal(json.error.code, 'AUTH_TOKEN_REVOKED');
  });
});

test('Phase 4.2: admin product review blocks deferred Social media services activation with 403 CATEGORY_DEFERRED and logs collision-resistant audit IDs', async () => {
  const db = createMemoryFirestore();
  await db.createDoc('admins/uid-admin', {
    uid: 'uid-admin',
    grantedAt: '2026-01-01T00:00:00.000Z',
  });
  await db.createDoc('suppliers/sup-ok', {
    supplierId: 'sup-ok',
    ownerUid: 'uid-sup',
    businessName: 'Approved Partner',
    contactEmail: 'sup@example.com',
    contactPhone: '+2348000000000',
    categoriesSupported: ['Virtual numbers'],
    complianceAttestationAccepted: true,
    approvalStatus: 'approved',
    reviewedByAdminUid: 'uid-admin',
    reviewNotes: 'Approved',
  });
  await db.createDoc('products/prod-deferred', {
    productId: 'prod-deferred',
    name: 'Brand Publishing Seat',
    description: 'Scheduled publishing seat listing.',
    category: 'Social media services',
    supplierId: 'sup-ok',
    supplierDisplayName: 'Approved Partner',
    supplierCostKobo: 500000,
    suggestedSellingPriceKobo: 700000,
    platformFeeRateBps: 250,
    availability: 'in_stock',
    subscriptionEligibility: 'pro_only',
    fulfilmentMethod: 'partner_seat',
    estimatedFulfilmentTime: '5 minutes',
    status: 'pending_approval',
    isDemoData: false,
  });
  await db.createDoc('products/prod-valid', {
    productId: 'prod-valid',
    name: 'Dedicated Business Number',
    description: 'Verified business support phone number.',
    category: 'Virtual numbers',
    supplierId: 'sup-ok',
    supplierDisplayName: 'Approved Partner',
    supplierCostKobo: 300000,
    suggestedSellingPriceKobo: 450000,
    platformFeeRateBps: 250,
    availability: 'in_stock',
    subscriptionEligibility: 'starter_and_pro',
    fulfilmentMethod: 'instant_digital',
    estimatedFulfilmentTime: 'Instant',
    status: 'pending_approval',
    isDemoData: false,
  });

  const verifyToken: VerifyTokenFn = async (token) => {
    if (token === 'admin-tok') {
      return {
        uid: 'uid-admin',
        email: 'admin@example.com',
        emailVerified: true,
        name: 'Admin',
        idToken: token,
      };
    }
    if (token === 'user-tok') {
      return {
        uid: 'uid-user',
        email: 'user@example.com',
        emailVerified: true,
        name: 'Reseller',
        idToken: token,
      };
    }
    throw new ApiHttpError(401, 'AUTH_TOKEN_INVALID', 'Invalid token');
  };

  const app = createServerApp({
    nodeEnv: 'test',
    firestoreClient: db,
    verifyToken,
  });

  await withServer(app, async (baseUrl) => {
    // Non-admin denied
    const nonAdminRes = await fetch(`${baseUrl}/api/v1/admin/products/prod-deferred/review`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Trying to activate' }),
    });
    assert.equal(nonAdminRes.status, 403);

    // Admin attempting to activate deferred category is rejected with 403 CATEGORY_DEFERRED
    const blockedRes = await fetch(`${baseUrl}/api/v1/admin/products/prod-deferred/review`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Attempt deferred activation' }),
    });
    assert.equal(blockedRes.status, 403);
    const blockedJson = (await blockedRes.json()) as { error: { code: string } };
    assert.equal(blockedJson.error.code, 'CATEGORY_DEFERRED');

    const storedDeferred = await db.getDoc('products/prod-deferred');
    assert.equal(storedDeferred?.status, 'pending_approval');

    // Valid product from approved supplier activates normally
    const okRes = await fetch(`${baseUrl}/api/v1/admin/products/prod-valid/review`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Looks compliant' }),
    });
    assert.equal(okRes.status, 200);
    const storedValid = await db.getDoc('products/prod-valid');
    assert.equal(storedValid?.status, 'active');

    // Concurrent admin actions generate unique collision-resistant logIds with 12-hex entropy
    await Promise.all([
      fetch(`${baseUrl}/api/v1/admin/products/prod-deferred/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer admin-tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'active', reviewNotes: 'Retry 1' }),
      }),
      fetch(`${baseUrl}/api/v1/admin/products/prod-deferred/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer admin-tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'active', reviewNotes: 'Retry 2' }),
      }),
    ]);

    const logs = await db.runQuery({ collectionId: 'auditLogs', limit: 50 });
    assert.ok(logs.length >= 4);
    const uniqueIds = new Set(logs.map((l) => l.id));
    assert.equal(uniqueIds.size, logs.length);
    for (const log of logs) {
      assert.match(log.id, /^log_\d+_[a-zA-Z0-9_-]+_[a-f0-9]{12}$/);
    }
  });
});

test('Phase 4.2 static rule-contract checks (NOT Firestore Emulator): ledger, subscriptionPayments, withdrawalSecurity, auditLogs, referrals, promo, and pricing constants', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');

  // A. Ledger transactions: entry validation, unrolled sum equality, restricted privileged categories, immutability
  assert.ok(rulesText.includes('function isValidLedgerEntry(entry)'));
  assert.ok(rulesText.includes('function sumLedgerDebits(entries)'));
  assert.ok(rulesText.includes('function sumLedgerCredits(entries)'));
  assert.ok(rulesText.includes('sumLedgerDebits(data.entries) == data.totalDebitKobo'));
  assert.ok(rulesText.includes('sumLedgerCredits(data.entries) == data.totalCreditKobo'));
  assert.ok(rulesText.includes('data.totalDebitKobo is int && data.totalDebitKobo > 0'));
  assert.ok(rulesText.includes("incoming().category == 'settlement_release'"));
  assert.ok(rulesText.includes("incoming().category == 'withdrawal_reservation'"));
  assert.ok(!rulesText.includes("|| incoming().resellerId == request.auth.uid\n          || ("));

  // B. Subscription payments: immutable promo/amount breakdown & strict 64-hex proof format
  assert.ok(rulesText.includes("incoming().serverProof.matches('^[a-f0-9]{64}$')"));
  assert.ok(rulesText.includes("incoming().get('introPromoApplied', false) == existing().get('introPromoApplied', false)"));
  assert.ok(rulesText.includes("incoming().get('discountAmountKobo', 0) == existing().get('discountAmountKobo', 0)"));

  // C. Withdrawal security: scrypt format, no admin/list exposure, guarded updates
  assert.ok(rulesText.includes("data.pinHash.matches('^scrypt\\\\$[a-f0-9]{32}\\\\$[a-f0-9]{128}$')"));
  assert.ok(rulesText.includes('match /withdrawalSecurity/{uid}'));
  assert.ok(rulesText.includes('allow get: if isValidId(uid) && isVerified() && isOwner(uid);'));
  assert.ok(rulesText.includes('allow list: if false;'));
  assert.ok(rulesText.includes('incoming().failedAttempts == existing().failedAttempts + 1'));

  // D. Audit logs: preserve existing prefix guard, add explicit allowlist & no-overwrite check
  assert.ok(rulesText.includes("!incoming().action.matches('^(admin|platform|system|ledger_admin)_.*')"));
  assert.ok(rulesText.includes('!exists(/databases/$(database)/documents/auditLogs/$(logId))'));
  assert.ok(rulesText.includes("'order_created_pending_payment'"));

  // E. Referral & promo privacy tightening
  assert.ok(rulesText.includes('resource == null || resource.data.uid == request.auth.uid'));
  assert.ok(rulesText.includes('resource.data.enabled == true'));
  assert.ok(rulesText.includes('resource.data.referrerUid == request.auth.uid'));

  // F. Deferred category removed from catalog product allowlist
  const productRuleBlock = rulesText.slice(
    rulesText.indexOf('function isValidCatalogProduct'),
    rulesText.indexOf('function isValidSupplierActivity'),
  );
  assert.equal(productRuleBlock.includes('Social media services'), false);

  // Bootstrap admin fallback intentionally preserved unchanged per Phase 4.2 mandate
  assert.ok(rulesText.includes("request.auth.token.email == 'abdullahimoyo66@gmail.com'"));

  // Business constants untouched
  assert.equal(DEFAULT_PLATFORM_FEE_BPS, 250);
  assert.equal(INTRO_MONTHLY_DISCOUNT_PERCENT, 15);
  assert.equal(getPlanPricingKobo('starter', 'monthly').amountKobo, 500000);
  assert.equal(getPlanPricingKobo('pro', 'monthly').amountKobo, 1800000);
});

test('Phase 4.2: dedicated AdminLayout, route protection, and module structure omit reseller sidebar items', () => {
  const adminRoute = matchAppRoute('/admin');
  assert.ok(adminRoute);
  assert.equal(adminRoute.environment, 'admin');
  assert.equal(adminRoute.robots, 'noindex, nofollow');

  const adminPageText = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/AdminPage.tsx'), 'utf-8');
  assert.ok(adminPageText.includes('AdminLayout'));
  assert.equal(adminPageText.includes('DashboardShell'), false);

  // Verify existing operational sections remain intact in AdminPage
  for (const anchor of [
    'admin-overview',
    'admin-suppliers',
    'admin-products',
    'admin-refunds',
    'admin-finance',
    'admin-referrals',
    'admin-security',
  ]) {
    assert.ok(adminPageText.includes(anchor), `Expected preserved section anchor: ${anchor}`);
  }

  // Verify reseller-only nav labels are absent from dedicated admin sidebar config
  const navLabels = ALL_ADMIN_NAV_ITEMS.map((item) => item.label);
  for (const resellerLabel of ['My Store', 'Smart Profit Engine', 'Tracking Links', 'Store Notice']) {
    assert.equal(navLabels.includes(resellerLabel), false);
  }
  assert.ok(ADMIN_NAV_GROUPS.length >= 3);

  // Verify organized admin directory structure exists
  for (const sub of [
    'layout',
    'navigation',
    'overview',
    'users',
    'suppliers',
    'products',
    'orders',
    'finance',
    'subscriptions',
    'security',
    'shared',
  ]) {
    assert.ok(
      fs.existsSync(path.resolve(process.cwd(), 'src/components/admin', sub)),
      `Missing src/components/admin/${sub}`,
    );
  }
});
