import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { ApiHttpError, buildAllowedOrigins, createServerApp } from './app.ts';
import type { VerifyTokenFn } from './firebaseAuth.ts';
import type { FirestoreClient, FirestoreCommitWrite, FirestoreQueryOptions } from './firestoreRest.ts';
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  OFFICIAL_CONTACT_EMAIL,
} from '../data/legalPolicies.ts';
import {
  evaluateSubscriptionEntitlements,
  type SubscriptionStatus,
} from '../lib/payments.ts';
import { buildVirtualNumberDirectoryList } from '../lib/virtualNumbers.ts';
import {
  AIRTIME_DATA_FAQ_ITEMS,
  VIRTUAL_NUMBERS_FAQ_ITEMS,
} from '../data/servicePagesContent.ts';
import {
  GAMING_FAQ_ITEMS,
  GIFT_CARDS_FAQ_ITEMS,
  USA_ESIM_FAQ_ITEMS,
  getGamingDemoProducts,
  getGiftCardDemoProducts,
  getUsaEsimDemoProducts,
} from '../data/proProductPagesContent.ts';

function createInMemoryFirestore(): FirestoreClient {
  const store = new Map<string, Record<string, unknown>>();
  const versions = new Map<string, string>();
  let seq = 0;
  const nextVersion = () => {
    seq += 1;
    return `2026-12-17T00:00:${String(Math.floor(seq / 1000)).padStart(2, '0')}.${String(seq % 1000).padStart(3, '0')}Z`;
  };

  return {
    async getDoc(docPath: string) {
      return store.get(docPath) ?? null;
    },
    async getDocWithMeta(docPath: string) {
      const data = store.get(docPath);
      if (!data) return null;
      return {
        data,
        updateTime: versions.get(docPath) ?? '2026-12-17T00:00:00.000Z',
      };
    },
    async createDoc(docPath: string, data: Record<string, unknown>) {
      if (store.has(docPath)) {
        throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', 'Document already exists.');
      }
      const now = nextVersion();
      store.set(docPath, { ...data, createdAt: now, updatedAt: now });
      versions.set(docPath, now);
    },
    async updateDocFields(docPath: string, data: Record<string, unknown>) {
      const existing = store.get(docPath);
      if (!existing) {
        throw new ApiHttpError(404, 'FIRESTORE_NOT_FOUND', 'Document not found.');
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
      if (writes.length > 500) {
        throw new ApiHttpError(
          400,
          'FIRESTORE_BATCH_LIMIT_EXCEEDED',
          `Firestore commit exceeds maximum of 500 writes (got ${writes.length}).`,
        );
      }
      // Phase 1: Validate all preconditions atomically before mutating anything
      for (const write of writes) {
        if (write.type === 'create') {
          if (store.has(write.docPath)) {
            throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', `Document already exists: ${write.docPath}`);
          }
        } else if (write.type === 'update') {
          if (!store.has(write.docPath)) {
            throw new ApiHttpError(404, 'FIRESTORE_NOT_FOUND', `Document not found: ${write.docPath}`);
          }
        }
        if (write.expectedUpdateTime !== undefined) {
          const currentVer = versions.get(write.docPath);
          if (currentVer !== write.expectedUpdateTime) {
            throw new ApiHttpError(
              409,
              'FIRESTORE_CONFLICT',
              `Precondition updateTime mismatch on ${write.docPath}.`,
            );
          }
        }
      }

      // Phase 2: Apply all writes together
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
        }
        if (matches) {
          results.push({ id: remainder, data });
        }
      }

      if (query.orderByField === '__name__') {
        const dir = query.orderDirection === 'DESCENDING' ? -1 : 1;
        results.sort((a, b) => (a.id < b.id ? -dir : a.id > b.id ? dir : 0));
      } else if (query.orderByField) {
        const field = query.orderByField;
        const dir = query.orderDirection === 'DESCENDING' ? -1 : 1;
        results.sort((a, b) => {
          const av = String(a.data[field] ?? '');
          const bv = String(b.data[field] ?? '');
          return av < bv ? -dir : av > bv ? dir : 0;
        });
      }

      if (query.startAfter && query.startAfter.length > 0) {
        const cursor = String(query.startAfter[0]);
        if (query.orderByField === '__name__') {
          const cursorId = cursor.includes('/') ? cursor.split('/').pop() || cursor : cursor;
          const isDesc = query.orderDirection === 'DESCENDING';
          results = results.filter((r) => (isDesc ? r.id < cursorId : r.id > cursorId));
        }
      }

      if (query.limit && query.limit > 0) {
        return results.slice(0, query.limit);
      }
      return results;
    },
  };
}

const mockVerifyToken: VerifyTokenFn = async (token: string) => {
  if (token === 'valid-reseller-verified') {
    return {
      uid: 'uid-reseller-1',
      email: 'kemi@example.com',
      emailVerified: true,
      name: 'Kemi Adeyemi',
      idToken: token,
    };
  }
  if (token === 'valid-other-verified') {
    return {
      uid: 'uid-reseller-2',
      email: 'tunde@example.com',
      emailVerified: true,
      name: 'Tunde Bello',
      idToken: token,
    };
  }
  if (token === 'valid-unverified') {
    return {
      uid: 'uid-unverified-1',
      email: 'newuser@example.com',
      emailVerified: false,
      name: 'New User',
      idToken: token,
    };
  }
  if (token === 'valid-admin') {
    return {
      uid: 'uid-admin-1',
      email: 'abdullahimoyo66@gmail.com',
      emailVerified: true,
      name: 'Platform Admin',
      idToken: token,
    };
  }
  if (token === 'valid-third-verified') {
    return {
      uid: 'uid-third-1',
      email: 'chidi@example.com',
      emailVerified: true,
      name: 'Chidi Obi',
      idToken: token,
    };
  }
  throw new ApiHttpError(401, 'AUTH_TOKEN_INVALID', 'Invalid token.');
};

async function withTestServer(
  app: ReturnType<typeof createServerApp>,
  fn: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('GET /api/v1/health returns structured status and baseline security headers', async () => {
  const app = createServerApp({
    nodeEnv: 'development',
    appUrl: 'https://preview.example.com',
    firebaseProjectId: '',
  });

  await withTestServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), null);
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = (await res.json()) as {
      status: string;
      service: string;
      apiVersion: string;
      environment: string;
      firebaseConfigured: boolean;
      timestamp: string;
    };
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'hustle-hub-api');
    assert.equal(body.apiVersion, 'v1');
    assert.equal(body.environment, 'development');
    assert.equal(body.firebaseConfigured, false);
    assert.ok(Date.parse(body.timestamp) > 0);
  });
});

test('Unknown /api routes return structured 404 JSON instead of HTML', async () => {
  const app = createServerApp({ nodeEnv: 'development' });

  await withTestServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as { error: { code: string; message: string } };
    assert.equal(body.error.code, 'API_NOT_FOUND');
    assert.ok(body.error.message.length > 0);
  });
});

test('CORS allows configured origins and rejects untrusted preflight origins', async () => {
  const allowed = buildAllowedOrigins({
    appUrl: 'https://hustlehub.example.com',
    corsAllowedOrigins: 'https://admin.hustlehub.example.com',
    nodeEnv: 'production',
  });
  assert.equal(allowed.has('https://hustlehub.example.com'), true);
  assert.equal(allowed.has('https://admin.hustlehub.example.com'), true);
  assert.equal(allowed.has('http://localhost:3000'), false);

  const app = createServerApp({
    nodeEnv: 'production',
    appUrl: 'https://hustlehub.example.com',
  });

  await withTestServer(app, async (baseUrl) => {
    const okPreflight = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://hustlehub.example.com' },
    });
    assert.equal(okPreflight.status, 204);
    assert.equal(
      okPreflight.headers.get('access-control-allow-origin'),
      'https://hustlehub.example.com',
    );

    const blockedPreflight = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.net' },
    });
    assert.equal(blockedPreflight.status, 403);
    assert.equal(blockedPreflight.headers.get('access-control-allow-origin'), null);
  });
});

test('Centralized JSON error handler catches malformed JSON and ApiHttpError constructs cleanly', async () => {
  const err = new ApiHttpError(400, 'BAD_REQUEST', 'Invalid request payload.');
  assert.equal(err.statusCode, 400);
  assert.equal(err.code, 'BAD_REQUEST');
  assert.equal(err.message, 'Invalid request payload.');

  const app = createServerApp({ nodeEnv: 'production' });

  await withTestServer(app, async (baseUrl) => {
    const malformedRes = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(malformedRes.status, 400);
    const malformedBody = (await malformedRes.json()) as { error: { code: string } };
    assert.equal(malformedBody.error.code, 'INVALID_JSON');
  });
});

test('Production mode serves built static assets and SPA index fallback without hijacking /api', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-dist-'));
  fs.writeFileSync(path.join(tempDist, 'index.html'), '<!doctype html><html><body>SPA_OK</body></html>');
  fs.writeFileSync(path.join(tempDist, 'app.txt'), 'ASSET_OK');

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      const assetRes = await fetch(`${baseUrl}/app.txt`);
      assert.equal(assetRes.status, 200);
      assert.equal(await assetRes.text(), 'ASSET_OK');

      const spaRes = await fetch(`${baseUrl}/dashboard`);
      assert.equal(spaRes.status, 200);
      assert.match(await spaRes.text(), /SPA_OK/);

      const apiRes = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(apiRes.status, 200);
      const apiBody = (await apiRes.json()) as { status: string };
      assert.equal(apiBody.status, 'ok');
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }
});

test('API rejects missing, invalid, and unverified tokens while enforcing store draft invariants and slug uniqueness', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Missing token
    const missingRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    assert.equal(missingRes.status, 401);

    // 2. Invalid token
    const invalidRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer bad-token' },
    });
    assert.equal(invalidRes.status, 401);

    // 3. Unverified user can register profile, but cannot access store wizard endpoints
    const regUnverified = await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-unverified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'New User',
        acceptedTerms: true,
        intendedPlanId: 'pro',
        intendedBillingPeriod: 'yearly',
      }),
    });
    assert.equal(regUnverified.status, 201);
    const regJson = (await regUnverified.json()) as {
      profile: { role: string; activeSubscriptionStatus: string; intendedPlanId: string };
    };
    assert.equal(regJson.profile.role, 'reseller');
    assert.equal(regJson.profile.activeSubscriptionStatus, 'none');
    assert.equal(regJson.profile.intendedPlanId, 'pro');

    const unverifiedSlugCheck = await fetch(`${baseUrl}/api/v1/stores/check-slug?slug=kemi-hub`, {
      headers: { Authorization: 'Bearer valid-unverified' },
    });
    assert.equal(unverifiedSlugCheck.status, 403);

    // 4. Verified reseller saves draft on Starter: server filters out Pro-only products & keeps published=false
    await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'Kemi Adeyemi',
        acceptedTerms: true,
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
      }),
    });

    const draftSaveRes = await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeName: 'Kemi Digital Hub',
        storeSlug: 'kemi-digital-hub',
        description: 'Fast virtual numbers and airtime bundles for businesses.',
        themeMode: 'dark',
        paletteId: 'amber-noir',
        typographyStyle: 'bold-grotesque',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'kemi@example.com',
        contactPhone: '+2348001234567',
        defaultMarkupPercent: 50,
        productPriceOverrides: { 'prod-01': 99999 },
        selectedProductIds: ['prod-01', 'prod-06'], // prod-06 is Pro Only -> must be filtered out on Starter
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    assert.equal(draftSaveRes.status, 200);
    const savedJson = (await draftSaveRes.json()) as {
      storeDraft: {
        published: boolean;
        subscriptionActivated: boolean;
        status: string;
        selectedProductIds: string[];
        productPriceOverrides: Record<string, number>;
      };
    };
    assert.equal(savedJson.storeDraft.published, false);
    assert.equal(savedJson.storeDraft.subscriptionActivated, false);
    assert.equal(savedJson.storeDraft.status, 'draft_private');
    assert.deepEqual(savedJson.storeDraft.selectedProductIds, ['prod-01']);
    assert.deepEqual(savedJson.storeDraft.productPriceOverrides, {});

    // 5. Second user cannot claim same slug (409)
    const slugCheckOther = await fetch(
      `${baseUrl}/api/v1/stores/check-slug?slug=kemi-digital-hub`,
      {
        headers: { Authorization: 'Bearer valid-other-verified' },
      },
    );
    assert.equal(slugCheckOther.status, 200);
    assert.equal(((await slugCheckOther.json()) as { available: boolean }).available, false);

    const duplicateSlugSave = await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeName: 'Duplicate Store',
        storeSlug: 'kemi-digital-hub',
        description: 'Attempting to reserve an already taken store slug.',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'tunde@example.com',
        contactPhone: '',
        defaultMarkupPercent: 25,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01'],
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 1,
      }),
    });
    assert.equal(duplicateSlugSave.status, 409);

    // 6. Non-admin reseller cannot access /api/v1/admin/overview (403); admin succeeds (200)
    const resellerAdminAttempt = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(resellerAdminAttempt.status, 403);

    const adminSuccess = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(adminSuccess.status, 200);
  });
});

test('M3 payment lifecycle, idempotency, Paystack HMAC webhook, and Starter vs Pro/expired entitlement guards', async () => {
  const firestoreClient = createInMemoryFirestore();
  const webhookSecret = 'test-paystack-webhook-secret-key';
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
    webhookSecret,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Provider comparison endpoint exposes Paystack recommendation
    const compRes = await fetch(`${baseUrl}/api/v1/payments/provider-comparison`);
    assert.equal(compRes.status, 200);
    const compJson = (await compRes.json()) as { recommendedProvider: string; sandboxMode: boolean };
    assert.equal(compJson.recommendedProvider, 'paystack');
    assert.equal(compJson.sandboxMode, true);

    // 2. Sales entitlement check before subscription -> 403 SUBSCRIPTION_INACTIVE
    const preSubSale = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ productId: 'prod-01' }),
    });
    assert.equal(preSubSale.status, 403);
    assert.equal(((await preSubSale.json()) as { error: { code: string } }).error.code, 'SUBSCRIPTION_INACTIVE');

    // 3. Initiate Starter Monthly sandbox payment with idempotency key
    const initPayload = {
      planId: 'starter',
      billingPeriod: 'monthly',
      channel: 'bank_transfer',
      idempotencyKey: 'idem-starter-monthly-01',
    };
    const init1 = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(initPayload),
    });
    assert.equal(init1.status, 201);
    const init1Json = (await init1.json()) as {
      idempotent: boolean;
      payment: { reference: string; amountKobo: number; status: string; liveChargeExecuted: boolean };
    };
    assert.equal(init1Json.idempotent, false);
    assert.equal(init1Json.payment.amountKobo, 425000);
    assert.equal(init1Json.payment.status, 'pending');
    assert.equal(init1Json.payment.liveChargeExecuted, false);

    // Replaying same idempotencyKey returns existing reference with idempotent=true
    const init2 = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(initPayload),
    });
    assert.equal(init2.status, 200);
    const init2Json = (await init2.json()) as {
      idempotent: boolean;
      payment: { reference: string };
    };
    assert.equal(init2Json.idempotent, true);
    assert.equal(init2Json.payment.reference, init1Json.payment.reference);

    // 4. Server-side verify -> activates sandbox Starter subscription (never live billing)
    const verifyRes = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: init1Json.payment.reference,
        simulatedOutcome: 'success',
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as {
      payment: { status: string; serverVerified: boolean };
      subscription: { status: string; planId: string; liveBillingActive: boolean };
      entitlements: { canAccessStarterCategories: boolean; canAccessProCategories: boolean };
    };
    assert.equal(verifyJson.payment.status, 'successful');
    assert.equal(verifyJson.payment.serverVerified, true);
    assert.equal(verifyJson.subscription.status, 'active');
    assert.equal(verifyJson.subscription.planId, 'starter');
    assert.equal(verifyJson.subscription.liveBillingActive, false);
    assert.equal(verifyJson.entitlements.canAccessStarterCategories, true);
    assert.equal(verifyJson.entitlements.canAccessProCategories, false);

    // 5. Starter can sell prod-01 (Virtual numbers), but CANNOT sell prod-06 (USA eSIM Pro Only)
    const starterAllowedSale = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ productId: 'prod-01' }),
    });
    assert.equal(starterAllowedSale.status, 200);

    const starterBlockedProSale = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ productId: 'prod-06' }),
    });
    assert.equal(starterBlockedProSale.status, 403);
    assert.equal(
      ((await starterBlockedProSale.json()) as { error: { code: string } }).error.code,
      'PRO_PLAN_REQUIRED',
    );

    // 6. Failed payment simulation closes as failed and cannot be forced to successful
    const failInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planId: 'pro',
        billingPeriod: 'quarterly',
        channel: 'card',
      }),
    });
    const failInitJson = (await failInit.json()) as { payment: { reference: string; amountKobo: number } };
    assert.equal(failInitJson.payment.amountKobo, 4860000);

    const failVerify = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: failInitJson.payment.reference,
        simulatedOutcome: 'failed',
      }),
    });
    assert.equal(failVerify.status, 200);
    assert.equal(((await failVerify.json()) as { payment: { status: string } }).payment.status, 'failed');

    const retryTerminal = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: failInitJson.payment.reference,
        simulatedOutcome: 'success',
      }),
    });
    assert.equal(retryTerminal.status, 409);

    // 7. Webhook HMAC-SHA512 verification + idempotent replay
    const webhookBody = JSON.stringify({
      event: 'charge.success',
      data: { reference: init1Json.payment.reference },
    });
    const badSigRes = await fetch(`${baseUrl}/api/v1/webhooks/paystack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': 'deadbeef',
      },
      body: webhookBody,
    });
    assert.equal(badSigRes.status, 401);

    const validSignature = crypto
      .createHmac('sha512', webhookSecret)
      .update(webhookBody)
      .digest('hex');

    const goodHook1 = await fetch(`${baseUrl}/api/v1/webhooks/paystack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': validSignature,
      },
      body: webhookBody,
    });
    assert.equal(goodHook1.status, 200);
    const goodHook1Json = (await goodHook1.json()) as { verified: boolean; idempotentReplay: boolean };
    assert.equal(goodHook1Json.verified, true);
    assert.equal(goodHook1Json.idempotentReplay, false);

    const goodHook2 = await fetch(`${baseUrl}/api/v1/webhooks/paystack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': validSignature,
      },
      body: webhookBody,
    });
    assert.equal(goodHook2.status, 200);
    assert.equal(((await goodHook2.json()) as { idempotentReplay: boolean }).idempotentReplay, true);
  });
});

test('M4 catalog boundaries, supplier admin approval gate, prohibited-goods rejection, and PII isolation', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Catalog products & assistant reflect Starter (2 eligible) vs Pro (8 eligible) & hide supplier PII
    const catalogStarterRes = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(catalogStarterRes.status, 200);
    const catalogStarterJson = (await catalogStarterRes.json()) as {
      effectivePlan: string;
      products: Array<{
        productId: string;
        eligibleForCaller: boolean;
        subscriptionEligibility: string;
        contactEmail?: string;
        contactPhone?: string;
      }>;
    };
    assert.equal(catalogStarterJson.effectivePlan, 'starter');
    assert.equal(catalogStarterJson.products.length, 8);
    assert.equal(catalogStarterJson.products.some((p) => p.productId === 'prod-03'), false);
    assert.equal(catalogStarterJson.products.filter((p) => p.eligibleForCaller).length, 2);
    assert.equal(catalogStarterJson.products[0].contactEmail, undefined);
    assert.equal(catalogStarterJson.products[0].contactPhone, undefined);

    const assistantProRes = await fetch(
      `${baseUrl}/api/v1/catalog/assistant?planId=pro&markupPercent=50`,
      {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      },
    );
    assert.equal(assistantProRes.status, 200);
    const assistantProJson = (await assistantProRes.json()) as {
      planId: string;
      recommendations: Array<{
        product: { productId: string };
        eligibleForPlan: boolean;
        recommendedSellingPriceKobo: number;
        estimatedGrossMarginKobo: number;
      }>;
    };
    assert.equal(assistantProJson.planId, 'pro');
    assert.equal(assistantProJson.recommendations.filter((r) => r.eligibleForPlan).length, 8);
    assert.equal(assistantProJson.recommendations.some((r) => r.product.productId === 'prod-03'), false);

    // 2. Supplier registration starts in pending_review and blocks product submission until admin approves
    const regSupRes = await fetch(`${baseUrl}/api/v1/suppliers/register`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        businessName: 'Horizon Digital Wholesale Ltd',
        contactEmail: 'confidential-ops@horizon.ng',
        contactPhone: '+2348099988877',
        categoriesSupported: ['USA eSIM services', 'Virtual numbers'],
        complianceAttestationAccepted: true,
      }),
    });
    assert.equal(regSupRes.status, 201);
    const regSupJson = (await regSupRes.json()) as {
      supplier: { supplierId: string; approvalStatus: string };
    };
    assert.equal(regSupJson.supplier.approvalStatus, 'pending_review');

    const unapprovedCreateRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Authorised Business Number',
        description: 'Official dedicated virtual routing line for SMEs.',
        category: 'Virtual numbers',
        supplierCostKobo: 400000,
        suggestedSellingPriceKobo: 600000,
      }),
    });
    assert.equal(unapprovedCreateRes.status, 403);
    assert.equal(
      ((await unapprovedCreateRes.json()) as { error: { code: string } }).error.code,
      'SUPPLIER_NOT_APPROVED',
    );

    // 3. Non-admin cannot approve supplier (403); admin approves (200)
    const nonAdminApproveRes = await fetch(
      `${baseUrl}/api/v1/admin/suppliers/${regSupJson.supplier.supplierId}/review`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-reseller-verified',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'approved' }),
      },
    );
    assert.equal(nonAdminApproveRes.status, 403);

    const adminApproveSupRes = await fetch(
      `${baseUrl}/api/v1/admin/suppliers/${regSupJson.supplier.supplierId}/review`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-admin',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'approved', reviewNotes: 'Verified business docs' }),
      },
    );
    assert.equal(adminApproveSupRes.status, 200);
    assert.equal(
      ((await adminApproveSupRes.json()) as { supplier: { approvalStatus: string } }).supplier
        .approvalStatus,
      'approved',
    );

    // 4. Prohibited product terms are rejected with 400 POLICY_VIOLATION
    const prohibitedProdRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Fake followers package',
        description: 'Automated bot boost for profiles.',
        category: 'Social media services',
        supplierCostKobo: 200000,
        suggestedSellingPriceKobo: 350000,
      }),
    });
    assert.equal(prohibitedProdRes.status, 400);
    assert.equal(
      ((await prohibitedProdRes.json()) as { error: { code: string } }).error.code,
      'POLICY_VIOLATION',
    );

    // 5. Valid supplier product starts pending_approval -> hidden from catalog until admin sets active
    const validProdRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'USA 20GB Business eSIM',
        description: 'Prepaid 30-day official roaming data eSIM for business travel.',
        category: 'USA eSIM services',
        supplierCostKobo: 2500000,
        suggestedSellingPriceKobo: 3500000,
        fulfilmentMethod: 'qr_activation',
        estimatedFulfilmentTime: 'Instant QR delivery',
      }),
    });
    assert.equal(validProdRes.status, 201);
    const validProdJson = (await validProdRes.json()) as {
      product: { productId: string; status: string; subscriptionEligibility: string };
    };
    assert.equal(validProdJson.product.status, 'pending_approval');
    assert.equal(validProdJson.product.subscriptionEligibility, 'pro_only');

    const beforeApprovalCatalog = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    const beforeApprovalJson = (await beforeApprovalCatalog.json()) as {
      products: Array<{ productId: string }>;
    };
    assert.equal(
      beforeApprovalJson.products.some((p) => p.productId === validProdJson.product.productId),
      false,
    );

    // Admin activates product -> now appears in reseller catalog without supplier confidential email/phone
    const adminActivateProdRes = await fetch(
      `${baseUrl}/api/v1/admin/products/${validProdJson.product.productId}/review`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-admin',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'active' }),
      },
    );
    assert.equal(adminActivateProdRes.status, 200);

    const afterApprovalCatalog = await fetch(`${baseUrl}/api/v1/catalog/products`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    const afterApprovalJson = (await afterApprovalCatalog.json()) as {
      products: Array<Record<string, unknown>>;
    };
    const found = afterApprovalJson.products.find(
      (p) => p.productId === validProdJson.product.productId,
    );
    assert.ok(found);
    assert.equal(found.supplierDisplayName, 'Horizon Digital Wholesale Ltd');
    assert.equal(found.contactEmail, undefined);
    assert.equal(found.contactPhone, undefined);
  });
});

test('M5 order checkout entitlement gating, immutable kobo snapshots, lifecycle transitions, cross-user isolation, and refund exclusion', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Checkout fails when store has no active sandbox subscription
    const unsubOrderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-01',
        quantity: 1,
      }),
    });
    assert.equal(unsubOrderRes.status, 403);
    assert.equal(
      ((await unsubOrderRes.json()) as { error: { code: string } }).error.code,
      'SUBSCRIPTION_INACTIVE',
    );

    // 2. Reseller activates Starter Monthly sandbox subscription & configures 50% markup store
    const initPay = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planId: 'starter',
        billingPeriod: 'monthly',
        channel: 'bank_transfer',
      }),
    });
    const initPayJson = (await initPay.json()) as { payment: { reference: string } };
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: initPayJson.payment.reference,
        simulatedOutcome: 'success',
      }),
    });

    // 3. Starter store blocks Pro-only product checkout (prod-06 USA eSIM)
    const blockedProOrder = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-06',
        quantity: 1,
      }),
    });
    assert.equal(blockedProOrder.status, 403);
    assert.equal(
      ((await blockedProOrder.json()) as { error: { code: string } }).error.code,
      'PRO_PLAN_REQUIRED',
    );

    // 4. Buyer places valid Starter order (2x prod-01 Virtual Numbers) -> frozen integer kobo snapshot
    const createOrd1 = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-01',
        quantity: 2,
      }),
    });
    assert.equal(createOrd1.status, 201);
    const ord1Json = (await createOrd1.json()) as {
      order: {
        orderId: string;
        orderStatus: string;
        paymentStatus: string;
        quantity: number;
        unitSellingPriceKobo: number;
        unitCostKobo: number;
        totalAmountKobo: number;
        totalCostKobo: number;
        feeKobo: number;
        resellerEarningsKobo: number;
      };
    };
    assert.equal(ord1Json.order.orderStatus, 'pending_payment');
    assert.equal(ord1Json.order.paymentStatus, 'pending');
    assert.equal(ord1Json.order.quantity, 2);
    assert.equal(ord1Json.order.totalAmountKobo, ord1Json.order.unitSellingPriceKobo * 2);
    assert.equal(ord1Json.order.totalCostKobo, ord1Json.order.unitCostKobo * 2);
    assert.ok(ord1Json.order.resellerEarningsKobo > 0);

    // 5. Cross-user isolation: unrelated 3rd user cannot read order (403)
    const crossRead = await fetch(`${baseUrl}/api/v1/orders/${ord1Json.order.orderId}`, {
      headers: { Authorization: 'Bearer valid-third-verified' },
    });
    assert.equal(crossRead.status, 403);

    // 6. Invalid transition pending_payment -> completed rejected (409)
    const illegalTransition = await fetch(
      `${baseUrl}/api/v1/orders/${ord1Json.order.orderId}/transition`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-reseller-verified',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ targetStatus: 'completed' }),
      },
    );
    assert.equal(illegalTransition.status, 409);

    // 7. Verify payment -> paid, then transition paid -> processing -> fulfilled -> completed
    const payOrd1 = await fetch(
      `${baseUrl}/api/v1/orders/${ord1Json.order.orderId}/verify-payment`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-other-verified',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ simulatedOutcome: 'paid' }),
      },
    );
    assert.equal(payOrd1.status, 200);
    assert.equal(((await payOrd1.json()) as { order: { orderStatus: string } }).order.orderStatus, 'paid');

    for (const nextStatus of ['processing', 'fulfilled', 'completed'] as const) {
      const trRes = await fetch(
        `${baseUrl}/api/v1/orders/${ord1Json.order.orderId}/transition`,
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer valid-reseller-verified',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ targetStatus: nextStatus }),
        },
      );
      assert.equal(trRes.status, 200);
      assert.equal(
        ((await trRes.json()) as { order: { orderStatus: string } }).order.orderStatus,
        nextStatus,
      );
    }

    // 8. Place & complete Order 2, then request refund and approve as admin
    const createOrd2 = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-02',
        quantity: 1,
      }),
    });
    assert.equal(createOrd2.status, 201);
    const ord2Id = ((await createOrd2.json()) as { order: { orderId: string } }).order.orderId;

    await fetch(`${baseUrl}/api/v1/orders/${ord2Id}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });
    for (const st of ['processing', 'fulfilled', 'completed'] as const) {
      await fetch(`${baseUrl}/api/v1/orders/${ord2Id}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: st }),
      });
    }

    const reqRefRes = await fetch(`${baseUrl}/api/v1/orders/${ord2Id}/refunds`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refundReason: 'Customer requested cancellation within sandbox test' }),
    });
    assert.equal(reqRefRes.status, 201);
    const reqRefJson = (await reqRefRes.json()) as {
      refund: { refundId: string; refundStatus: string; livePayoutExecuted: boolean };
    };
    assert.equal(reqRefJson.refund.refundStatus, 'requested');
    assert.equal(reqRefJson.refund.livePayoutExecuted, false);

    // Duplicate refund while refund_pending blocked (409)
    const dupRefRes = await fetch(`${baseUrl}/api/v1/orders/${ord2Id}/refunds`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refundReason: 'Duplicate refund test attempt' }),
    });
    assert.equal(dupRefRes.status, 409);

    // Non-admin cannot approve refund (403); admin approves (200)
    const nonAdminRef = await fetch(
      `${baseUrl}/api/v1/admin/refunds/${reqRefJson.refund.refundId}/review`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-reseller-verified',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'approved_recorded' }),
      },
    );
    assert.equal(nonAdminRef.status, 403);

    const adminApproveRef = await fetch(
      `${baseUrl}/api/v1/admin/refunds/${reqRefJson.refund.refundId}/review`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-admin',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'approved_recorded', reviewNotes: 'Sandbox ledger refund ok' }),
      },
    );
    assert.equal(adminApproveRef.status, 200);
    const approvedRefJson = (await adminApproveRef.json()) as {
      order: { orderStatus: string; paymentStatus: string };
    };
    assert.equal(approvedRefJson.order.orderStatus, 'refunded');
    assert.equal(approvedRefJson.order.paymentStatus, 'refunded');

    // 9. Expire reseller's subscription -> new checkout blocked (403 SUBSCRIPTION_EXPIRED), existing orders remain readable & exclude refunded earnings!
    await firestoreClient.updateDocFields(
      'subscriptions/uid-reseller-1',
      {
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
      },
      'valid-reseller-verified',
    );

    const expiredCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-other-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-01',
        quantity: 1,
      }),
    });
    assert.equal(expiredCheckout.status, 403);
    assert.equal(
      ((await expiredCheckout.json()) as { error: { code: string } }).error.code,
      'SUBSCRIPTION_EXPIRED',
    );

    const resellerOrdersRes = await fetch(`${baseUrl}/api/v1/orders/reseller`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(resellerOrdersRes.status, 200);
    const resellerOrdersJson = (await resellerOrdersRes.json()) as {
      orders: Array<{ orderId: string }>;
      summary: {
        totalOrders: number;
        completedOrders: number;
        refundedOrders: number;
        completedNetEarningsKobo: number;
      };
    };
    assert.equal(resellerOrdersJson.summary.totalOrders, 2);
    assert.equal(resellerOrdersJson.summary.completedOrders, 1);
    assert.equal(resellerOrdersJson.summary.refundedOrders, 1);
    assert.equal(
      resellerOrdersJson.summary.completedNetEarningsKobo,
      ord1Json.order.resellerEarningsKobo,
    );
  });
});

test('M6 double-entry financial ledger, settlement idempotency, refund reversal, and isolation', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    const initPay = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const ref = ((await initPay.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: ref, simulatedOutcome: 'success' }),
    });

    // Order A: Buyer pays -> Pending Earnings (not yet Available)
    const ordARes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1', productId: 'prod-01', quantity: 1 }),
    });
    assert.equal(ordARes.status, 201);
    const ordA = ((await ordARes.json()) as { order: { orderId: string; resellerEarningsKobo: number } }).order;

    await fetch(`${baseUrl}/api/v1/orders/${ordA.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });

    const walletPendingRes = await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(walletPendingRes.status, 200);
    const walletPending = (await walletPendingRes.json()) as {
      wallet: { pendingEarningsKobo: number; availableBalanceKobo: number };
    };
    assert.equal(walletPending.wallet.pendingEarningsKobo, ordA.resellerEarningsKobo);
    assert.equal(walletPending.wallet.availableBalanceKobo, 0);

    // Complete Order A -> settles into availableBalanceKobo
    for (const st of ['processing', 'fulfilled', 'completed'] as const) {
      await fetch(`${baseUrl}/api/v1/orders/${ordA.orderId}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: st }),
      });
    }

    // Duplicate settlement attempt returns idempotent: true without double-crediting
    const dupSettleRes = await fetch(`${baseUrl}/api/v1/ledger/settle/${ordA.orderId}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(dupSettleRes.status, 200);
    assert.equal(((await dupSettleRes.json()) as { idempotent: boolean }).idempotent, true);

    const walletSettledRes = await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    const walletSettled = (await walletSettledRes.json()) as {
      wallet: {
        pendingEarningsKobo: number;
        availableBalanceKobo: number;
        totalCompletedEarningsKobo: number;
      };
      currentMonthStatement: { closingBalanceKobo: number; earningsKobo: number };
    };
    assert.equal(walletSettled.wallet.pendingEarningsKobo, 0);
    assert.equal(walletSettled.wallet.availableBalanceKobo, ordA.resellerEarningsKobo);
    assert.equal(walletSettled.wallet.totalCompletedEarningsKobo, ordA.resellerEarningsKobo);
    assert.equal(walletSettled.currentMonthStatement.closingBalanceKobo, ordA.resellerEarningsKobo);

    // Order B: Buyer pays -> Refund requested -> Admin approves refund -> Ledger posts reversal referencing original tx
    const ordBRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1', productId: 'prod-01', quantity: 1 }),
    });
    const ordB = ((await ordBRes.json()) as {
      order: { orderId: string; totalAmountKobo: number; resellerEarningsKobo: number };
    }).order;
    await fetch(`${baseUrl}/api/v1/orders/${ordB.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });
    const reqRefundRes = await fetch(`${baseUrl}/api/v1/orders/${ordB.orderId}/refunds`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refundReason: 'Customer cancelled delivery before activation' }),
    });
    assert.equal(reqRefundRes.status, 201);
    const refundId = ((await reqRefundRes.json()) as { refund: { refundId: string } }).refund.refundId;
    const approveRefundRes = await fetch(`${baseUrl}/api/v1/admin/refunds/${refundId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved_recorded', reviewNotes: 'Sandbox refund approved' }),
    });
    assert.equal(approveRefundRes.status, 200);

    const refundTxRes = await fetch(`${baseUrl}/api/v1/ledger/transactions?filter=refunds`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    const refundTxJson = (await refundTxRes.json()) as {
      transactions: Array<{ category: string; reversalOfTransactionId?: string; totalDebitKobo: number; totalCreditKobo: number }>;
    };
    assert.equal(refundTxJson.transactions.length, 1);
    assert.equal(refundTxJson.transactions[0].category, 'refund_reversal');
    assert.equal(refundTxJson.transactions[0].reversalOfTransactionId, `lgr_pay_${ordB.orderId}`);
    assert.equal(refundTxJson.transactions[0].totalDebitKobo, refundTxJson.transactions[0].totalCreditKobo);

    const walletAfterRefund = (await (
      await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { wallet: { pendingEarningsKobo: number; availableBalanceKobo: number; refundAdjustmentsKobo: number } };
    assert.equal(walletAfterRefund.wallet.pendingEarningsKobo, 0);
    assert.equal(walletAfterRefund.wallet.availableBalanceKobo, ordA.resellerEarningsKobo);
    assert.equal(walletAfterRefund.wallet.refundAdjustmentsKobo, ordB.totalAmountKobo);

    // Cross-reseller isolation: other user cannot settle uid-reseller-1 order or read uid-reseller-1 balance
    const crossSettle = await fetch(`${baseUrl}/api/v1/ledger/settle/${ordA.orderId}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(crossSettle.status, 403);

    const otherWalletRes = await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    const otherWallet = (await otherWalletRes.json()) as {
      wallet: { availableBalanceKobo: number };
      recentTransactions: unknown[];
    };
    assert.equal(otherWallet.wallet.availableBalanceKobo, 0);
    assert.equal(otherWallet.recentTransactions.length, 0);

    // Non-admin rejected on ledger adjustments; Admin adjustment credits balance
    const nonAdminAdj = await fetch(`${baseUrl}/api/v1/admin/ledger/adjustments`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resellerId: 'uid-reseller-1',
        direction: 'credit',
        amountKobo: 25000,
        reason: 'Unauthorized self credit',
      }),
    });
    assert.equal(nonAdminAdj.status, 403);

    const adminAdj = await fetch(`${baseUrl}/api/v1/admin/ledger/adjustments`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resellerId: 'uid-reseller-1',
        direction: 'credit',
        amountKobo: 25000,
        reason: 'Sandbox bonus reconciliation',
      }),
    });
    assert.equal(adminAdj.status, 201);

    const txFilterRes = await fetch(`${baseUrl}/api/v1/ledger/transactions?filter=adjustments`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(txFilterRes.status, 200);
    const txFilterJson = (await txFilterRes.json()) as { transactions: Array<{ category: string }> };
    assert.equal(txFilterJson.transactions.length, 1);
    assert.equal(txFilterJson.transactions[0].category, 'adjustment');
  });
});

test('M7 sandbox withdrawals: PIN hashing, masked NUBAN, ledger reservation, admin approval, and release', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Activate subscription and create 2 paid orders (Order 1 stays pending_payment/paid, Order 2 completes)
    const initPay = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const ref = ((await initPay.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: ref, simulatedOutcome: 'success' }),
    });

    // Order 1 (pending earnings only, quantity 2 -> 564,250 kobo)
    const ord1Res = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1', productId: 'prod-01', quantity: 2 }),
    });
    const ord1 = ((await ord1Res.json()) as { order: { orderId: string; resellerEarningsKobo: number } }).order;
    await fetch(`${baseUrl}/api/v1/orders/${ord1.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });

    // 2. Add sandbox bank account -> stored masked without plaintext NUBAN
    const bankRes = await fetch(`${baseUrl}/api/v1/withdrawals/bank-accounts`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bankCode: '058',
        accountNumber: '0123456789',
        accountHolderName: 'Ada Reseller Ventures',
        setAsDefault: true,
      }),
    });
    assert.equal(bankRes.status, 201);
    const bankJson = (await bankRes.json()) as {
      bankAccount: {
        accountId: string;
        maskedAccountNumber: string;
        last4: string;
        verificationStatus: string;
        accountNumber?: string;
      };
    };
    assert.equal(bankJson.bankAccount.maskedAccountNumber, '******6789');
    assert.equal(bankJson.bankAccount.last4, '6789');
    assert.equal(bankJson.bankAccount.accountNumber, undefined);
    assert.equal(bankJson.bankAccount.verificationStatus, 'sandbox_unverified');

    // 3. Configure withdrawal PIN -> verify stored hashed via scrypt (never plaintext)
    const pinRes = await fetch(`${baseUrl}/api/v1/withdrawals/security/pin`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '482910' }),
    });
    assert.equal(pinRes.status, 200);
    const storedPinDoc = await firestoreClient.getDoc('withdrawalSecurity/uid-reseller-1', 'valid-reseller-verified');
    assert.ok(storedPinDoc);
    assert.ok(String(storedPinDoc.pinHash).startsWith('scrypt$'));
    assert.equal(String(storedPinDoc.pinHash).includes('482910'), false);

    // 4. Reject withdrawal from pending-only earnings (availableBalanceKobo is still 0)
    const pendingFailRes = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '482910' }),
    });
    assert.equal(pendingFailRes.status, 400);
    assert.equal(
      ((await pendingFailRes.json()) as { error: { code: string } }).error.code,
      'INSUFFICIENT_AVAILABLE_BALANCE',
    );

    // Complete Order 1 -> unlocks 564,250 kobo (> 500,000 minimum)
    for (const st of ['processing', 'fulfilled', 'completed'] as const) {
      await fetch(`${baseUrl}/api/v1/orders/${ord1.orderId}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: st }),
      });
    }

    // 5. Reject below-minimum withdrawal & wrong PIN
    const belowMinRes = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 250_000, pin: '482910' }),
    });
    assert.equal(belowMinRes.status, 400);
    assert.equal(((await belowMinRes.json()) as { error: { code: string } }).error.code, 'BELOW_MINIMUM_WITHDRAWAL');

    const wrongPinRes = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '999999' }),
    });
    assert.equal(wrongPinRes.status, 403);
    assert.equal(((await wrongPinRes.json()) as { error: { code: string } }).error.code, 'INVALID_WITHDRAWAL_PIN');

    // 6. Valid withdrawal request -> reserves 500,000 kobo, blocks duplicate active request, enforces livePayoutExecuted: false
    const wd1Res = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '482910', idempotencyKey: 'wd-key-01' }),
    });
    assert.equal(wd1Res.status, 201);
    const wd1Json = (await wd1Res.json()) as {
      withdrawal: { withdrawalId: string; status: string; feeKobo: number; netPayoutKobo: number; livePayoutExecuted: boolean };
    };
    assert.equal(wd1Json.withdrawal.status, 'pending_review');
    assert.equal(wd1Json.withdrawal.feeKobo, 5_000);
    assert.equal(wd1Json.withdrawal.netPayoutKobo, 495_000);
    assert.equal(wd1Json.withdrawal.livePayoutExecuted, false);

    // Duplicate concurrent withdrawal rejected (even if another reseller balance check passes, maxPending=1)
    const dupActiveRes = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '482910', idempotencyKey: 'wd-key-02' }),
    });
    assert.equal(dupActiveRes.status, 409);

    const walletAfterReserve = (await (
      await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { wallet: { availableBalanceKobo: number; reservedForWithdrawalKobo: number } };
    assert.equal(walletAfterReserve.wallet.reservedForWithdrawalKobo, 500_000);
    assert.equal(walletAfterReserve.wallet.availableBalanceKobo, ord1.resellerEarningsKobo - 500_000);

    // 7. Non-admin cannot approve withdrawal; Admin rejection releases reserved balance
    const nonAdminApprove = await fetch(
      `${baseUrl}/api/v1/admin/withdrawals/${wd1Json.withdrawal.withdrawalId}/review`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approved' }),
      },
    );
    assert.equal(nonAdminApprove.status, 403);

    const adminReject = await fetch(
      `${baseUrl}/api/v1/admin/withdrawals/${wd1Json.withdrawal.withdrawalId}/review`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'rejected', rejectionReason: 'Sandbox verification check requested' }),
      },
    );
    assert.equal(adminReject.status, 200);

    const walletAfterReject = (await (
      await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { wallet: { availableBalanceKobo: number; reservedForWithdrawalKobo: number } };
    assert.equal(walletAfterReject.wallet.reservedForWithdrawalKobo, 0);
    assert.equal(walletAfterReject.wallet.availableBalanceKobo, ord1.resellerEarningsKobo);

    // 8. Second withdrawal -> Admin completes through approved -> processing -> completed (sandbox only!)
    const wd2Res = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '482910', idempotencyKey: 'wd-key-03' }),
    });
    assert.equal(wd2Res.status, 201);
    const wd2Id = ((await wd2Res.json()) as { withdrawal: { withdrawalId: string } }).withdrawal.withdrawalId;

    for (const step of ['approved', 'processing', 'completed'] as const) {
      const stepRes = await fetch(`${baseUrl}/api/v1/admin/withdrawals/${wd2Id}/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: step }),
      });
      assert.equal(stepRes.status, 200);
      const stepJson = (await stepRes.json()) as { livePayoutExecuted: boolean };
      assert.equal(stepJson.livePayoutExecuted, false);
    }

    const finalWallet = (await (
      await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      wallet: { availableBalanceKobo: number; reservedForWithdrawalKobo: number; totalWithdrawalsKobo: number };
    };
    assert.equal(finalWallet.wallet.reservedForWithdrawalKobo, 0);
    assert.equal(finalWallet.wallet.totalWithdrawalsKobo, 500_000);
    assert.equal(finalWallet.wallet.availableBalanceKobo, ord1.resellerEarningsKobo - 500_000);
  });
});

test('M8 customers, tracking attribution, duplicate visit dedupe, notice expiry, referral cap, self-referral block, and refund exclusion', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Draft private store cannot create public tracking links or expose store notice
    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Ada Growth Hub',
        storeSlug: 'ada-growth-hub',
        description: 'Official digital tools store',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'ada@example.com',
        contactPhone: '+2348001234567',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01'],
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });

    const draftLinkBlocked = await fetch(`${baseUrl}/api/v1/marketing/links`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'WhatsApp Bio', campaign: 'launch', channel: 'whatsapp' }),
    });
    assert.equal(draftLinkBlocked.status, 403);
    assert.equal(((await draftLinkBlocked.json()) as { error: { code: string } }).error.code, 'STORE_PRIVATE_DRAFT');

    const draftPublicNotice = await fetch(`${baseUrl}/api/v1/public/stores/ada-growth-hub/notice`);
    assert.equal(draftPublicNotice.status, 200);
    assert.equal(((await draftPublicNotice.json()) as { available: boolean }).available, false);

    // 2. Activate sandbox subscription -> now tracking links & public store notice work
    const initPay = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const ref = ((await initPay.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: ref, simulatedOutcome: 'success' }),
    });

    // Reject unsafe URL notice, accept clean active notice, reject expired notice publicly
    const unsafeNotice = await fetch(`${baseUrl}/api/v1/marketing/notice`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Promo',
        message: 'Visit https://phishing.example.com',
        tone: 'promo',
        enabled: true,
        expiresAt: '',
      }),
    });
    assert.equal(unsafeNotice.status, 400);

    const activeNoticeRes = await fetch(`${baseUrl}/api/v1/marketing/notice`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Weekend Delivery Hours',
        message: 'Instant virtual number fulfilment active 24/7 in sandbox mode.',
        tone: 'hours',
        enabled: true,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    });
    assert.equal(activeNoticeRes.status, 200);

    const publicNoticeOk = (await (
      await fetch(`${baseUrl}/api/v1/public/stores/ada-growth-hub/notice`)
    ).json()) as { available: boolean; notice: { title: string } | null };
    assert.equal(publicNoticeOk.available, true);
    assert.equal(publicNoticeOk.notice?.title, 'Weekend Delivery Hours');

    // 3. Create tracking link + verify duplicate visit protection
    const createLinkRes = await fetch(`${baseUrl}/api/v1/marketing/links`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Flyer QR', campaign: 'dec-promo', channel: 'qr_print' }),
    });
    assert.equal(createLinkRes.status, 201);
    const linkJson = (await createLinkRes.json()) as {
      link: { linkId: string; token: string; destinationPath: string };
    };
    assert.ok(linkJson.link.token.startsWith('trk_'));
    assert.equal(
      linkJson.link.destinationPath,
      `/orders?store=ada-growth-hub&trk=${encodeURIComponent(linkJson.link.token)}`,
    );

    const visit1 = await fetch(`${baseUrl}/api/v1/public/tracking/${linkJson.link.token}/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorToken: 'browser-session-xyz123' }),
    });
    assert.equal(visit1.status, 201);
    assert.equal(((await visit1.json()) as { countedUniqueVisit: boolean }).countedUniqueVisit, true);

    const visit2Dup = await fetch(`${baseUrl}/api/v1/public/tracking/${linkJson.link.token}/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorToken: 'browser-session-xyz123' }),
    });
    assert.equal(visit2Dup.status, 200);
    assert.equal(((await visit2Dup.json()) as { duplicateProtected: boolean }).duplicateProtected, true);

    // 4. Enable referral programme & generate referral codes
    const refCfgRes = await fetch(`${baseUrl}/api/v1/referrals/config`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: true,
        rewardType: 'fixed_kobo',
        rewardValue: 500_000, // high value to test earnings cap
        maxRewardPerOrderKobo: 500_000,
        minimumOrderAmountKobo: 100_000,
        referralCodePrefix: 'ADA',
      }),
    });
    assert.equal(refCfgRes.status, 200);

    // Reseller generates code; Buyer tries self-referral using buyer's own code -> rejected
    const buyerOwnCodeRes = await fetch(`${baseUrl}/api/v1/referrals/codes`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1' }),
    });
    assert.equal(buyerOwnCodeRes.status, 201);
    const buyerOwnCode = ((await buyerOwnCodeRes.json()) as { referralCode: { code: string } }).referralCode.code;

    const selfRefCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-01',
        quantity: 1,
        referralCode: buyerOwnCode,
      }),
    });
    assert.equal(selfRefCheckout.status, 400);
    assert.equal(((await selfRefCheckout.json()) as { error: { code: string } }).error.code, 'SELF_REFERRAL_BLOCKED');

    // Reseller issues code -> Buyer checks out with trackingToken + referralCode -> paid -> completed
    const resellerCodeRes = await fetch(`${baseUrl}/api/v1/referrals/codes`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1' }),
    });
    const resellerCode = ((await resellerCodeRes.json()) as { referralCode: { code: string } }).referralCode.code;

    const attrCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: 'uid-reseller-1',
        productId: 'prod-01',
        quantity: 1,
        trackingToken: linkJson.link.token,
        referralCode: resellerCode,
      }),
    });
    assert.equal(attrCheckout.status, 201);
    const attrOrd = ((await attrCheckout.json()) as {
      order: { orderId: string; resellerEarningsKobo: number };
    }).order;

    await fetch(`${baseUrl}/api/v1/orders/${attrOrd.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });
    for (const st of ['processing', 'fulfilled', 'completed'] as const) {
      await fetch(`${baseUrl}/api/v1/orders/${attrOrd.orderId}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: st }),
      });
    }

    // Verify marketing overview shows uniqueVisits === 1 (not 2!), attributedOrders === 1, and capped referral reward
    const mktRes = (await (
      await fetch(`${baseUrl}/api/v1/marketing/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      summary: {
        totalVisits: number;
        uniqueVisits: number;
        qrVisits: number;
        attributedOrders: number;
        qualifiedReferralsCount: number;
        referralRewardsKobo: number;
      };
    };
    assert.equal(mktRes.summary.totalVisits, 2);
    assert.equal(mktRes.summary.uniqueVisits, 1);
    assert.equal(mktRes.summary.qrVisits, 1);
    assert.equal(mktRes.summary.attributedOrders, 1);
    assert.equal(mktRes.summary.qualifiedReferralsCount, 1);
    assert.equal(mktRes.summary.referralRewardsKobo, Math.floor(attrOrd.resellerEarningsKobo * 0.5));

    // 5. Customer ownership isolation & privacy anonymization
    const otherCustomersRes = (await (
      await fetch(`${baseUrl}/api/v1/customers`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as { customers: unknown[] };
    assert.equal(otherCustomersRes.customers.length, 0);

    const resellerCustRes = (await (
      await fetch(`${baseUrl}/api/v1/customers`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { customers: Array<{ customerKey: string; customerEmail: string }> };
    assert.equal(resellerCustRes.customers.length, 1);
    const custKey = resellerCustRes.customers[0].customerKey;

    const crossAnon = await fetch(`${baseUrl}/api/v1/customers/${custKey}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymize: true }),
    });
    assert.equal(crossAnon.status, 403);

    const anonOk = await fetch(`${baseUrl}/api/v1/customers/${custKey}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymize: true }),
    });
    assert.equal(anonOk.status, 200);

    const afterAnon = (await (
      await fetch(`${baseUrl}/api/v1/customers`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { customers: Array<{ customerEmail: string; status: string }> };
    assert.equal(afterAnon.customers[0].status, 'anonymized');
    assert.equal(afterAnon.customers[0].customerEmail, 'redacted@privacy.local');

    // 6. Refund order -> referral reward excluded & attributedOrders drops back to 0!
    const refReqRes = await fetch(`${baseUrl}/api/v1/orders/${attrOrd.orderId}/refunds`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refundReason: 'Buyer requested sandbox refund' }),
    });
    const refundId = ((await refReqRes.json()) as { refund: { refundId: string } }).refund.refundId;
    await fetch(`${baseUrl}/api/v1/admin/refunds/${refundId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved_recorded' }),
    });

    const mktAfterRefund = (await (
      await fetch(`${baseUrl}/api/v1/marketing/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      summary: { attributedOrders: number; qualifiedReferralsCount: number; referralRewardsKobo: number };
    };
    assert.equal(mktAfterRefund.summary.attributedOrders, 0);
    assert.equal(mktAfterRefund.summary.qualifiedReferralsCount, 0);
    assert.equal(mktAfterRefund.summary.referralRewardsKobo, 0);
  });
});

async function seedVerifiedResellerStoreAndBalance(params: {
  baseUrl: string;
  resellerToken: string;
  resellerUid: string;
  buyerToken: string;
  slug: string;
  storeName: string;
  accountNumber: string;
  pin: string;
  quantity?: number;
  productId?: string;
}) {
  const { baseUrl, resellerToken, resellerUid, buyerToken, slug, storeName, accountNumber, pin } = params;
  await fetch(`${baseUrl}/api/v1/stores/draft`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeName,
      storeSlug: slug,
      description: `${storeName} verified sandbox storefront.`,
      themeMode: 'light',
      paletteId: 'amber-noir',
      typographyStyle: 'modern-sans',
      logoDataUrl: '',
      logoFileName: '',
      contactEmail: `${slug}@example.com`,
      contactPhone: '+2348001234567',
      defaultMarkupPercent: 100,
      productPriceOverrides: {},
      selectedProductIds: ['prod-01', 'prod-03'],
      intendedPlanId: 'pro',
      intendedBillingPeriod: 'monthly',
      wizardStep: 4,
    }),
  });

  const initPay = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
  });
  const ref = ((await initPay.json()) as { payment: { reference: string } }).payment.reference;
  await fetch(`${baseUrl}/api/v1/payments/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference: ref, simulatedOutcome: 'success' }),
  });

  const checkoutRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${buyerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeId: resellerUid,
      productId: params.productId ?? 'prod-01',
      quantity: params.quantity ?? 3,
    }),
  });
  assert.equal(checkoutRes.status, 201);
  const order = ((await checkoutRes.json()) as { order: { orderId: string; resellerEarningsKobo: number } }).order;

  await fetch(`${baseUrl}/api/v1/orders/${order.orderId}/verify-payment`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${buyerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ simulatedOutcome: 'paid' }),
  });
  for (const st of ['processing', 'fulfilled', 'completed'] as const) {
    await fetch(`${baseUrl}/api/v1/orders/${order.orderId}/transition`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetStatus: st }),
    });
  }

  const bankRes = await fetch(`${baseUrl}/api/v1/withdrawals/bank-accounts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bankCode: '058',
      accountNumber,
      accountHolderName: `${storeName} Owner`,
      setAsDefault: true,
    }),
  });
  assert.equal(bankRes.status, 201);
  const accountId = ((await bankRes.json()) as { bankAccount: { accountId: string } }).bankAccount.accountId;

  const pinRes = await fetch(`${baseUrl}/api/v1/withdrawals/security/pin`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resellerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  assert.equal(pinRes.status, 200);

  return { order, accountId };
}

test('M8 Gate Phase 2: strict cross-account isolation and RBAC enforcement across wallet, ledger, withdrawals, customers, marketing, referrals, and admin APIs', async () => {
  const db = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient: db,
  });

  await withTestServer(app, async (baseUrl) => {
    // Seed Reseller A (uid-reseller-1) and Reseller B (uid-reseller-2)
    const setupA = await seedVerifiedResellerStoreAndBalance({
      baseUrl,
      resellerToken: 'valid-reseller-verified',
      resellerUid: 'uid-reseller-1',
      buyerToken: 'valid-third-verified',
      slug: 'reseller-a-store',
      storeName: 'Reseller A Digital',
      accountNumber: '0123456781',
      pin: '1122',
    });

    const setupB = await seedVerifiedResellerStoreAndBalance({
      baseUrl,
      resellerToken: 'valid-other-verified',
      resellerUid: 'uid-reseller-2',
      buyerToken: 'valid-third-verified',
      slug: 'reseller-b-store',
      storeName: 'Reseller B Digital',
      accountNumber: '0123456782',
      pin: '3344',
    });

    // Reseller B creates a withdrawal, tracking link, and referral code
    const wdBRes = await fetch(`${baseUrl}/api/v1/withdrawals/request`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountKobo: 500_000, pin: '3344', idempotencyKey: 'wd-b-sec-1' }),
    });
    assert.equal(wdBRes.status, 201);
    const wdBId = ((await wdBRes.json()) as { withdrawal: { withdrawalId: string } }).withdrawal.withdrawalId;

    const linkBRes = await fetch(`${baseUrl}/api/v1/marketing/links`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'B Private Link', campaign: 'b-camp', channel: 'whatsapp' }),
    });
    assert.equal(linkBRes.status, 201);
    const linkBId = ((await linkBRes.json()) as { link: { linkId: string } }).link.linkId;

    await fetch(`${baseUrl}/api/v1/referrals/config`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, referralCodePrefix: 'RESB' }),
    });

    const custBList = (await (
      await fetch(`${baseUrl}/api/v1/customers`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as { customers: Array<{ customerKey: string }> };
    assert.equal(custBList.customers.length, 1);
    const custBKey = custBList.customers[0].customerKey;

    // Reseller A attempts cross-account reads & mutations using Reseller B's resource IDs
    const aWallet = (await (
      await fetch(`${baseUrl}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { recentTransactions: Array<{ resellerId: string; orderId: string }> };
    assert.ok(aWallet.recentTransactions.every((t) => t.resellerId === 'uid-reseller-1'));
    assert.ok(!aWallet.recentTransactions.some((t) => t.orderId === setupB.order.orderId));

    const aTxRes = (await (
      await fetch(`${baseUrl}/api/v1/ledger/transactions`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { transactions: Array<{ resellerId: string; withdrawalId: string }> };
    assert.ok(aTxRes.transactions.every((t) => t.resellerId === 'uid-reseller-1'));
    assert.ok(!aTxRes.transactions.some((t) => t.withdrawalId === wdBId));

    const aWdOverview = (await (
      await fetch(`${baseUrl}/api/v1/withdrawals/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      bankAccounts: Array<{ accountId: string; resellerId: string }>;
      withdrawals: Array<{ withdrawalId: string; resellerId: string }>;
    };
    assert.ok(aWdOverview.bankAccounts.every((b) => b.resellerId === 'uid-reseller-1'));
    assert.ok(!aWdOverview.bankAccounts.some((b) => b.accountId === setupB.accountId));
    assert.ok(aWdOverview.withdrawals.every((w) => w.resellerId === 'uid-reseller-1'));
    assert.ok(!aWdOverview.withdrawals.some((w) => w.withdrawalId === wdBId));

    const aMkt = (await (
      await fetch(`${baseUrl}/api/v1/marketing/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { links: Array<{ linkId: string }> };
    assert.ok(!aMkt.links.some((l) => l.linkId === linkBId));

    const aRef = (await (
      await fetch(`${baseUrl}/api/v1/referrals/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { config: { referralCodePrefix: string } };
    assert.notEqual(aRef.config.referralCodePrefix, 'RESB');

    // Cross-account targeted attacks with Reseller B's exact IDs -> MUST return 403
    const forbiddenChecks: Array<Promise<Response>> = [
      fetch(`${baseUrl}/api/v1/orders/${setupB.order.orderId}`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/orders/${setupB.order.orderId}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: 'completed' }),
      }),
      fetch(`${baseUrl}/api/v1/orders/${setupB.order.orderId}/refunds`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refundReason: 'Cross-account hijack attempt' }),
      }),
      fetch(`${baseUrl}/api/v1/ledger/settle/${setupB.order.orderId}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/withdrawals/${wdBId}/cancel`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/withdrawals/bank-accounts/${setupB.accountId}/default`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/customers/${custBKey}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: 'Cross-account overwrite' }),
      }),
      fetch(`${baseUrl}/api/v1/marketing/links/${linkBId}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: false }),
      }),
      // Admin endpoints blocked for both Reseller A and Reseller B
      fetch(`${baseUrl}/api/v1/admin/withdrawals`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/admin/withdrawals/${wdBId}/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approved' }),
      }),
      fetch(`${baseUrl}/api/v1/admin/refunds`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl}/api/v1/admin/ledger/adjustments`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resellerId: 'uid-reseller-1',
          direction: 'credit',
          amountKobo: 100000,
          reason: 'Self credit exploit',
        }),
      }),
    ];

    const responses = await Promise.all(forbiddenChecks);
    for (let i = 0; i < responses.length; i += 1) {
      assert.equal(
        responses[i].status,
        403,
        `Expected 403 Forbidden for cross-account/RBAC check #${i}, got ${responses[i].status}`,
      );
    }

    // Also verify Reseller A store draft, statements & reconciliation only expose Reseller A's records
    const aDraft = (await (
      await fetch(`${baseUrl}/api/v1/stores/my-draft`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { storeDraft: { storeSlug: string } };
    assert.equal(aDraft.storeDraft.storeSlug, 'reseller-a-store');
    assert.ok(setupA.order.resellerEarningsKobo > 0);

    const aReconcile = (await (
      await fetch(`${baseUrl}/api/v1/ledger/reconcile`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      resellerId: string;
      reconciliation: { checkedOrderCount: number; checkedWithdrawalCount: number; reconciled: boolean };
    };
    assert.equal(aReconcile.resellerId, 'uid-reseller-1');
    assert.equal(aReconcile.reconciliation.checkedOrderCount, 1);
    assert.equal(aReconcile.reconciliation.checkedWithdrawalCount, 0);
    assert.equal(aReconcile.reconciliation.reconciled, true);
  });
});

test('M8 Gate Phase 3 & 4: concurrent withdrawal atomicity (single & multi-instance), idempotency, race state transitions, and API reconciliation', async () => {
  const db = createInMemoryFirestore();
  // Two separate Express server apps sharing the same Firestore DB (simulates distributed multi-instance deployment!)
  const appInstance1 = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient: db,
  });
  const appInstance2 = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient: db,
  });

  const server1 = http.createServer(appInstance1);
  const server2 = http.createServer(appInstance2);
  await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', () => resolve()));
  await new Promise<void>((resolve) => server2.listen(0, '127.0.0.1', () => resolve()));
  const baseUrl1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;
  const baseUrl2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

  try {
    // Seed ₦11,000+ settled available balance (3x canonical prod-01 @ 100% markup)
    await seedVerifiedResellerStoreAndBalance({
      baseUrl: baseUrl1,
      resellerToken: 'valid-reseller-verified',
      resellerUid: 'uid-reseller-1',
      buyerToken: 'valid-other-verified',
      slug: 'conc-store',
      storeName: 'Concurrency Guard Store',
      accountNumber: '0123456799',
      pin: '7788',
      quantity: 3,
      productId: 'prod-01',
    });

    const walletBefore = (await (
      await fetch(`${baseUrl1}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { wallet: { availableBalanceKobo: number } };
    const startingBalance = walletBefore.wallet.availableBalanceKobo;
    assert.ok(startingBalance > 1_000_000);

    // 1. Single-instance simultaneous Promise.all withdrawal requests exceeding balance
    const amountKobo = Math.floor(startingBalance * 0.7); // 2x 70% > 100%
    const [singleA, singleB] = await Promise.all([
      fetch(`${baseUrl1}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo, pin: '7788' }),
      }),
      fetch(`${baseUrl1}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo, pin: '7788' }),
      }),
    ]);

    const statuses1 = [singleA.status, singleB.status].sort();
    assert.equal(statuses1[0], 201);
    assert.ok(statuses1[1] === 400 || statuses1[1] === 409);

    const overviewAfterSingle = (await (
      await fetch(`${baseUrl1}/api/v1/withdrawals/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      wallet: { availableBalanceKobo: number; reservedForWithdrawalKobo: number };
      withdrawals: Array<{ withdrawalId: string; status: string }>;
    };
    assert.equal(overviewAfterSingle.withdrawals.length, 1);
    assert.equal(overviewAfterSingle.wallet.reservedForWithdrawalKobo, amountKobo);
    assert.equal(overviewAfterSingle.wallet.availableBalanceKobo, startingBalance - amountKobo);

    // Cancel first withdrawal to reset for distributed test
    const firstWdId = overviewAfterSingle.withdrawals[0].withdrawalId;
    const cancelRes = await fetch(`${baseUrl1}/api/v1/withdrawals/${firstWdId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(cancelRes.status, 200);

    // 2. Multi-instance concurrent race across server1 & server2 WITHOUT shared memory lock!
    const [distA, distB] = await Promise.all([
      fetch(`${baseUrl1}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo, pin: '7788' }),
      }),
      fetch(`${baseUrl2}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo, pin: '7788' }),
      }),
    ]);
    const distStatuses = [distA.status, distB.status].sort();
    assert.equal(distStatuses[0], 201);
    assert.equal(distStatuses[1], 409);

    const afterDistOverview = (await (
      await fetch(`${baseUrl1}/api/v1/withdrawals/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as {
      wallet: { availableBalanceKobo: number; reservedForWithdrawalKobo: number };
      withdrawals: Array<{ withdrawalId: string; status: string }>;
    };
    const activeDist = afterDistOverview.withdrawals.filter((w) => w.status === 'pending_review');
    assert.equal(activeDist.length, 1);
    assert.equal(afterDistOverview.wallet.reservedForWithdrawalKobo, amountKobo);
    assert.equal(afterDistOverview.wallet.availableBalanceKobo, startingBalance - amountKobo);

    // 3. Concurrent cancel vs admin approve vs admin reject across server1 & server2
    const targetWdId = activeDist[0].withdrawalId;
    const [raceCancel, raceApprove, raceReject] = await Promise.all([
      fetch(`${baseUrl1}/api/v1/withdrawals/${targetWdId}/cancel`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      }),
      fetch(`${baseUrl2}/api/v1/admin/withdrawals/${targetWdId}/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approved' }),
      }),
      fetch(`${baseUrl1}/api/v1/admin/withdrawals/${targetWdId}/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'rejected', rejectionReason: 'Concurrent rejection check' }),
      }),
    ]);
    const raceStatuses = [raceCancel.status, raceApprove.status, raceReject.status];
    const wins = raceStatuses.filter((s) => s === 200).length;
    assert.equal(wins, 1, `Expected strictly 1 winner across concurrent state transitions, got ${raceStatuses.join(',')}`);

    // If approved won, drive to completed and test duplicate completion blocked; otherwise if cancelled/rejected won, test release happened once
    const afterRaceWd = (await (
      await fetch(`${baseUrl1}/api/v1/withdrawals/overview`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { withdrawals: Array<{ withdrawalId: string; status: string }> };
    const finalRaceStatus = afterRaceWd.withdrawals.find((w) => w.withdrawalId === targetWdId)?.status;
    if (finalRaceStatus === 'approved') {
      await fetch(`${baseUrl1}/api/v1/admin/withdrawals/${targetWdId}/review`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'processing' }),
      });
      const [comp1, comp2] = await Promise.all([
        fetch(`${baseUrl1}/api/v1/admin/withdrawals/${targetWdId}/review`, {
          method: 'POST',
          headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: 'completed' }),
        }),
        fetch(`${baseUrl2}/api/v1/admin/withdrawals/${targetWdId}/review`, {
          method: 'POST',
          headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: 'completed' }),
        }),
      ]);
      assert.equal([comp1.status, comp2.status].filter((s) => s === 200).length, 1);
    }

    // 4. Simultaneous duplicate idempotencyKey retry across server1 & server2 (500,000 kobo)
    // Ensure available balance is enough (or credit via admin adjustment if completed took 70%)
    const currentWallet = (await (
      await fetch(`${baseUrl1}/api/v1/ledger/wallet`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { wallet: { availableBalanceKobo: number } };
    if (currentWallet.wallet.availableBalanceKobo < 600_000) {
      await fetch(`${baseUrl1}/api/v1/admin/ledger/adjustments`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resellerId: 'uid-reseller-1',
          direction: 'credit',
          amountKobo: 1_000_000,
          reason: 'Top-up for concurrent idempotency test',
        }),
      });
    }

    const [idempA, idempB] = await Promise.all([
      fetch(`${baseUrl1}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo: 500_000, pin: '7788', idempotencyKey: 'shared-idem-key-99' }),
      }),
      fetch(`${baseUrl2}/api/v1/withdrawals/request`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountKobo: 500_000, pin: '7788', idempotencyKey: 'shared-idem-key-99' }),
      }),
    ]);
    assert.ok(idempA.status === 201 || idempA.status === 200);
    assert.ok(idempB.status === 201 || idempB.status === 200);
    const idempBodyA = (await idempA.json()) as { withdrawal: { withdrawalId: string } };
    const idempBodyB = (await idempB.json()) as { withdrawal: { withdrawalId: string } };
    assert.equal(idempBodyA.withdrawal.withdrawalId, idempBodyB.withdrawal.withdrawalId);

    // 5. Phase 4 API Reconciliation Check after all concurrency stress
    const recRes = await fetch(`${baseUrl1}/api/v1/ledger/reconcile`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(recRes.status, 200);
    const recJson = (await recRes.json()) as {
      resellerId: string;
      reconciliation: {
        reconciled: boolean;
        errorCount: number;
        rawAccountBalancesKobo: { availableBalanceKobo: number; reservedForWithdrawalKobo: number };
        walletSummaryComparison: { expectedActiveWithdrawalReservedKobo: number; actualLedgerReservedKobo: number };
      };
    };
    assert.equal(recJson.resellerId, 'uid-reseller-1');
    assert.equal(recJson.reconciliation.reconciled, true);
    assert.equal(recJson.reconciliation.errorCount, 0);
    assert.ok(recJson.reconciliation.rawAccountBalancesKobo.availableBalanceKobo >= 0);
    assert.equal(recJson.reconciliation.rawAccountBalancesKobo.reservedForWithdrawalKobo, 500_000);
    assert.equal(recJson.reconciliation.walletSummaryComparison.expectedActiveWithdrawalReservedKobo, 500_000);
  } finally {
    await new Promise<void>((resolve, reject) => server1.close((err) => (err ? reject(err) : resolve())));
    await new Promise<void>((resolve, reject) => server2.close((err) => (err ? reject(err) : resolve())));
  }
});

test('M9 Option A checkout enforcement, CODM Top-Ups, analytics overview, Smart Profit Engine, CSV exports, and Pro entitlement gating', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Setup Starter reseller (uid-reseller-1) and Pro reseller (uid-reseller-2)
    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Starter Hub NG',
        storeSlug: 'starter-hub-ng',
        description: 'Starter storefront',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'starter@example.com',
        contactPhone: '+2348000000001',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01'],
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    const initStarter = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refStarter = ((await initStarter.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refStarter, simulatedOutcome: 'success' }),
    });

    // Pro reseller store draft initially underpricing CODM (prod-09 cost = 350,000 kobo / ₦3,500) to verify 422 margin block
    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Pro Gaming Store',
        storeSlug: 'pro-gaming-store',
        description: 'Pro gaming top-ups & eSIMs',
        themeMode: 'dark',
        paletteId: 'emerald-mint',
        typographyStyle: 'bold-grotesque',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'pro@example.com',
        contactPhone: '+2348000000002',
        defaultMarkupPercent: 50,
        productPriceOverrides: { 'prod-09': 6800 }, // Exact cost: cannot cover 2.5% platform + Paystack fee!
        selectedProductIds: ['prod-01', 'prod-09'],
        intendedPlanId: 'pro',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    const initPro = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refPro = ((await initPro.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refPro, simulatedOutcome: 'success' }),
    });

    // 2. Starter entitlement gates: blocked from CODM checkout, Smart Profit Engine, Simulator, and detailed CSV exports
    const starterCodmBlock = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-third-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1', productId: 'prod-09', quantity: 1 }),
    });
    assert.equal(starterCodmBlock.status, 403);
    assert.equal(((await starterCodmBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    const starterSmartProfitBlock = await fetch(`${baseUrl}/api/v1/analytics/smart-profit`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterSmartProfitBlock.status, 403);
    assert.equal(((await starterSmartProfitBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    const starterSimBlock = await fetch(`${baseUrl}/api/v1/analytics/simulate-profit`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitCostKobo: 350000, unitSellingPriceKobo: 525000, monthlyUnits: 20 }),
    });
    assert.equal(starterSimBlock.status, 403);
    assert.equal(((await starterSimBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    const starterProductsCsvBlock = await fetch(`${baseUrl}/api/v1/reports/export?type=products&preset=all`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterProductsCsvBlock.status, 403);
    assert.equal(((await starterProductsCsvBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    // Starter CAN read analytics overview & P&L CSV export
    const starterOverviewOk = await fetch(`${baseUrl}/api/v1/analytics/overview?preset=all`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterOverviewOk.status, 200);
    const starterOverviewJson = (await starterOverviewOk.json()) as {
      hasSmartProfitAccess: boolean;
      canExportFullReports: boolean;
      report: { kpis: { paidOrdersCount: number; grossPaidRevenueKobo: number } };
    };
    assert.equal(starterOverviewJson.hasSmartProfitAccess, false);
    assert.equal(starterOverviewJson.canExportFullReports, false);

    const starterPnlCsvOk = await fetch(`${baseUrl}/api/v1/reports/export?type=pnl&preset=all`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterPnlCsvOk.status, 200);
    assert.ok(starterPnlCsvOk.headers.get('content-type')?.includes('text/csv'));

    // 3. Option A negative-margin rejection (422 INSUFFICIENT_SELLING_MARGIN)
    const underpricedCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-third-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-2', productId: 'prod-09', quantity: 1 }),
    });
    assert.equal(underpricedCheckout.status, 422);
    assert.equal(
      ((await underpricedCheckout.json()) as { error: { code: string } }).error.code,
      'INSUFFICIENT_SELLING_MARGIN',
    );

    // Clear override so Pro 50% markup gives ₦5,250 (525,000 kobo) on CODM prod-09
    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Pro Gaming Store',
        storeSlug: 'pro-gaming-store',
        description: 'Pro gaming top-ups & eSIMs',
        themeMode: 'dark',
        paletteId: 'emerald-mint',
        typographyStyle: 'bold-grotesque',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'pro@example.com',
        contactPhone: '+2348000000002',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01', 'prod-09'],
        intendedPlanId: 'pro',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });

    // 4. Pro CODM checkout succeeds with Option A separate platform + gateway fees and zero customer surcharge
    const codmCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-third-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: 'uid-reseller-2',
        productId: 'prod-09',
        quantity: 2,
        customerName: 'Chidi Gamer',
      }),
    });
    assert.equal(codmCheckout.status, 201);
    const codmOrder = ((await codmCheckout.json()) as {
      order: {
        orderId: string;
        productId: string;
        totalAmountKobo: number;
        totalCostKobo: number;
        platformFeeKobo: number;
        gatewayFeeKobo: number;
        gatewayFeeEstimated: boolean;
        totalFeesKobo: number;
        feeKobo: number;
        resellerEarningsKobo: number;
        isDemoOrder: boolean;
      };
    }).order;

    assert.equal(codmOrder.productId, 'prod-09');
    assert.equal(codmOrder.isDemoOrder, true);
    assert.equal(codmOrder.totalAmountKobo, 2_040_000); // 2 * ₦10,200, zero surcharge
    assert.equal(codmOrder.totalCostKobo, 1_360_000); // 2 * ₦6,800
    assert.equal(codmOrder.platformFeeKobo, 51_000); // 2.5% of 2,040,000
    assert.equal(codmOrder.gatewayFeeKobo, 40_600); // 1.5% of 2,040,000 + 10,000 = 30,600 + 10,000
    assert.equal(codmOrder.gatewayFeeEstimated, true);
    assert.equal(codmOrder.totalFeesKobo, 91_600);
    assert.equal(codmOrder.feeKobo, 91_600);
    assert.equal(codmOrder.resellerEarningsKobo, 2_040_000 - 1_360_000 - 91_600);

    await fetch(`${baseUrl}/api/v1/orders/${codmOrder.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-third-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });
    for (const st of ['processing', 'fulfilled', 'completed'] as const) {
      await fetch(`${baseUrl}/api/v1/orders/${codmOrder.orderId}/transition`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus: st }),
      });
    }

    // 5. Pro Analytics Overview includes CODM & 6 chart series + zero cross-account leakage to Starter
    const proOverviewRes = await fetch(`${baseUrl}/api/v1/analytics/overview?preset=all`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(proOverviewRes.status, 200);
    const proOverview = (await proOverviewRes.json()) as {
      hasSmartProfitAccess: boolean;
      canExportFullReports: boolean;
      report: {
        kpis: {
          paidOrdersCount: number;
          grossPaidRevenueKobo: number;
          platformFeesKobo: number;
          gatewayFeesKobo: number;
          netProfitKobo: number;
        };
        charts: {
          revenueVsProfitSeries: unknown[];
          ordersAndRefundsSeries: unknown[];
          categoryBreakdownSeries: unknown[];
          productMarginSeries: unknown[];
          customerSplitSeries: unknown[];
          marketingFunnelSeries: unknown[];
        };
        productPerformance: Array<{ productId: string; isDemoData: boolean; paidOrders: number; netProfitKobo: number }>;
      };
    };
    assert.equal(proOverview.hasSmartProfitAccess, true);
    assert.equal(proOverview.canExportFullReports, true);
    assert.equal(proOverview.report.kpis.paidOrdersCount, 1);
    assert.equal(proOverview.report.kpis.grossPaidRevenueKobo, 2_040_000);
    assert.equal(proOverview.report.kpis.platformFeesKobo, 51_000);
    assert.equal(proOverview.report.kpis.gatewayFeesKobo, 40_600);
    assert.equal(proOverview.report.kpis.netProfitKobo, codmOrder.resellerEarningsKobo);
    assert.ok(proOverview.report.charts.revenueVsProfitSeries.length >= 1);
    assert.equal(proOverview.report.charts.customerSplitSeries.length, 2);
    assert.equal(proOverview.report.charts.marketingFunnelSeries.length, 4);

    const codmPerf = proOverview.report.productPerformance.find((p) => p.productId === 'prod-09');
    assert.ok(codmPerf);
    assert.equal(codmPerf.isDemoData, true);
    assert.equal(codmPerf.paidOrders, 1);
    assert.equal(codmPerf.netProfitKobo, codmOrder.resellerEarningsKobo);

    // Cross-account check: Starter reseller still sees 0 paid orders
    const starterCheckAfter = (await (
      await fetch(`${baseUrl}/api/v1/analytics/overview?preset=all`, {
        headers: { Authorization: 'Bearer valid-reseller-verified' },
      })
    ).json()) as { report: { kpis: { paidOrdersCount: number; grossPaidRevenueKobo: number } } };
    assert.equal(starterCheckAfter.report.kpis.paidOrdersCount, 0);
    assert.equal(starterCheckAfter.report.kpis.grossPaidRevenueKobo, 0);

    // 6. Pro Smart Profit Engine, Option A Simulator, and Full CSV Exports (zero customer email PII)
    const smartRes = await fetch(`${baseUrl}/api/v1/analytics/smart-profit?preset=all`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(smartRes.status, 200);
    const smartJson = (await smartRes.json()) as {
      report: {
        actualProfit: { reconciledFromLedger: boolean; periodKpis: { netProfitKobo: number } };
        priceRecommendations: Array<{ productId: string; breakEvenPriceKobo: number }>;
        insights: Array<{ id: string }>;
      };
    };
    assert.equal(smartJson.report.actualProfit.reconciledFromLedger, true);
    assert.equal(smartJson.report.actualProfit.periodKpis.netProfitKobo, codmOrder.resellerEarningsKobo);
    assert.ok(smartJson.report.priceRecommendations.some((r) => r.productId === 'prod-09'));
    assert.ok(smartJson.report.insights.length >= 1);

    const simRes = await fetch(`${baseUrl}/api/v1/analytics/simulate-profit`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitCostKobo: 680_000, unitSellingPriceKobo: 1_020_000, monthlyUnits: 30, unitsPerOrder: 1 }),
    });
    assert.equal(simRes.status, 200);
    const simJson = (await simRes.json()) as {
      simulation: { platformFeeRateBps: number; gatewayFeeEstimated: boolean; perOrderPlatformFeeKobo: number };
    };
    assert.equal(simJson.simulation.platformFeeRateBps, 250);
    assert.equal(simJson.simulation.gatewayFeeEstimated, true);
    assert.equal(simJson.simulation.perOrderPlatformFeeKobo, 25_500);

    const custCsvRes = await fetch(`${baseUrl}/api/v1/reports/export?type=customers_summary&preset=all`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(custCsvRes.status, 200);
    const custCsvText = await custCsvRes.text();
    assert.ok(custCsvText.includes('Chidi Gamer'));
    assert.equal(custCsvText.includes('@example.com'), false, 'Analytics CSV exports must omit customer email PII');

    const prodCsvRes = await fetch(`${baseUrl}/api/v1/reports/export?type=products&preset=all`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(prodCsvRes.status, 200);
    const prodCsvText = await prodCsvRes.text();
    assert.ok(prodCsvText.includes('prod-09'));
    assert.ok(prodCsvText.includes('Demo Data'));
  });
});

test('Social Media Services blocks deferred catalog browsing, eligibility checks, and checkout for both Starter and Pro while blocking bots/fake engagement/guaranteed organic growth', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Setup active Starter reseller (uid-reseller-1) and active Pro reseller (uid-reseller-2)
    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Starter Social Viewer',
        storeSlug: 'starter-social-viewer',
        description: 'Starter store',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'starter@example.com',
        contactPhone: '+2348000000010',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01', 'prod-03'],
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    const starterDraftRes = await fetch(`${baseUrl}/api/v1/stores/my-draft`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterDraftRes.status, 200);
    const starterDraftJson = (await starterDraftRes.json()) as {
      storeDraft: { selectedProductIds: string[] };
    };
    assert.deepEqual(starterDraftJson.storeDraft.selectedProductIds, ['prod-01']);

    const initStarter = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refStarter = ((await initStarter.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refStarter, simulatedOutcome: 'success' }),
    });

    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Pro Social Hub',
        storeSlug: 'pro-social-hub',
        description: 'Pro social store',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'pro@example.com',
        contactPhone: '+2348000000011',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01', 'prod-03'],
        intendedPlanId: 'pro',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    const initPro = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refPro = ((await initPro.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refPro, simulatedOutcome: 'success' }),
    });

    // 2. Approved supplier submits non-compliant Social Media Services (blocked) and compliant listing (approved)
    const regSupRes = await fetch(`${baseUrl}/api/v1/suppliers/register`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: 'Verified Social Growth Partner',
        contactEmail: 'ops@socialpartner.example.com',
        contactPhone: '+2348000000099',
        categoriesSupported: ['Social media services'],
        complianceAttestationAccepted: true,
      }),
    });
    assert.equal(regSupRes.status, 201);
    const supId = ((await regSupRes.json()) as { supplier: { supplierId: string } }).supplier.supplierId;

    await fetch(`${baseUrl}/api/v1/admin/suppliers/${supId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Verified partner' }),
    });

    for (const badPayload of [
      {
        name: 'Instagram Engagement Bot Service',
        description: 'Automated bot actions for pages.',
      },
      {
        name: 'TikTok Views Pack',
        description: 'Includes fake engagement and guaranteed organic growth.',
      },
    ]) {
      const rejected = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...badPayload,
          category: 'Social media services',
          supplierCostKobo: 300000,
          suggestedSellingPriceKobo: 450000,
        }),
      });
      assert.equal(rejected.status, 400);
      assert.equal(((await rejected.json()) as { error: { code: string } }).error.code, 'POLICY_VIOLATION');
    }

    const compliantRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Instagram & TikTok Eligible Reach Campaign',
        description: 'Authorised ad-supported promotion for business pages from an approved partner.',
        category: 'Social media services',
        supplierCostKobo: 400000,
        suggestedSellingPriceKobo: 600000,
      }),
    });
    assert.equal(compliantRes.status, 201);
    const approvedProdId = ((await compliantRes.json()) as { product: { productId: string } }).product.productId;

    const adminActivateDeferredRes = await fetch(`${baseUrl}/api/v1/admin/products/${approvedProdId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Compliant service approved' }),
    });
    assert.equal(adminActivateDeferredRes.status, 403);
    const adminActivateDeferredBody = (await adminActivateDeferredRes.json()) as { error: { code: string } };
    assert.equal(adminActivateDeferredBody.error.code, 'CATEGORY_DEFERRED');

    // Simulate a pre-existing historical active deferred listing in Firestore to prove
    // customer-facing browsing, eligible-check, and checkout remain blocked as defense in depth.
    await firestoreClient.updateDocFields(`products/${approvedProdId}`, { status: 'active' });

    // 3. Deferred Social media services (both demo prod-03 and dynamic listings) are excluded from customer-facing catalog API
    const starterCatalogRes = await fetch(
      `${baseUrl}/api/v1/catalog/products?category=${encodeURIComponent('Social media services')}`,
      { headers: { Authorization: 'Bearer valid-reseller-verified' } },
    );
    assert.equal(starterCatalogRes.status, 200);
    const starterCatJson = (await starterCatalogRes.json()) as {
      products: Array<{ productId: string; eligibleForCaller: boolean; isDemoData: boolean; subscriptionEligibility: string }>;
    };
    assert.deepEqual(starterCatJson.products, []);

    // 4. Both Starter AND Pro are rejected with 403 CATEGORY_DEFERRED without leaking product/supplier details
    for (const [label, token, storeId] of [
      ['Starter', 'valid-reseller-verified', 'uid-reseller-1'],
      ['Pro', 'valid-other-verified', 'uid-reseller-2'],
    ] as const) {
      const eligibleBlock = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: approvedProdId }),
      });
      assert.equal(eligibleBlock.status, 403, `Expected 403 on eligible-check for ${label}`);
      const eligibleBody = (await eligibleBlock.json()) as { error: { code: string; message: string } };
      assert.equal(eligibleBody.error.code, 'CATEGORY_DEFERRED');
      assert.equal(/social|partner|campaign|prod-03/i.test(eligibleBody.error.message), false);

      const checkoutBlock = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, productId: approvedProdId, quantity: 1 }),
      });
      assert.equal(checkoutBlock.status, 403, `Expected 403 on checkout for ${label}`);
      const checkoutBody = (await checkoutBlock.json()) as { error: { code: string; message: string } };
      assert.equal(checkoutBody.error.code, 'CATEGORY_DEFERRED');
      assert.equal(/social|partner|campaign|prod-03/i.test(checkoutBody.error.message), false);
    }

    // 5. Pro store draft also strips deferred prod-03
    const proDraftRes = await fetch(`${baseUrl}/api/v1/stores/my-draft`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(proDraftRes.status, 200);
    const proDraftJson = (await proDraftRes.json()) as { storeDraft: { selectedProductIds: string[] } };
    assert.deepEqual(proDraftJson.storeDraft.selectedProductIds, ['prod-01']);

    // 6. Eligible products continue to pass for Starter (prod-01) and Pro (prod-04)
    const starterOk = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-01' }),
    });
    assert.equal(starterOk.status, 200);

    const proOk = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-04' }),
    });
    assert.equal(proOk.status, 200);
  });
});

test('M9 Hardening: Analytics and Marketing APIs reject cross-tenant overrides, validate custom dates, filter marketing visits by UTC date range, and expose real reconciliation discrepancies', async () => {
  const db = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient: db,
  });

  await withTestServer(app, async (baseUrl) => {
    // Seed Pro reseller (uid-reseller-2) and Starter reseller (uid-reseller-1)
    await seedVerifiedResellerStoreAndBalance({
      baseUrl,
      resellerToken: 'valid-other-verified',
      resellerUid: 'uid-reseller-2',
      buyerToken: 'valid-third-verified',
      slug: 'pro-hardening-store',
      storeName: 'Pro Hardening Store',
      accountNumber: '0123456791',
      pin: '4455',
      quantity: 1,
      productId: 'prod-01',
    });

    await fetch(`${baseUrl}/api/v1/stores/draft`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Starter Hardening Store',
        storeSlug: 'starter-hardening-store',
        description: 'Starter store',
        themeMode: 'light',
        paletteId: 'amber-noir',
        typographyStyle: 'modern-sans',
        logoDataUrl: '',
        logoFileName: '',
        contactEmail: 'starter@example.com',
        contactPhone: '+2348000000022',
        defaultMarkupPercent: 50,
        productPriceOverrides: {},
        selectedProductIds: ['prod-01'],
        intendedPlanId: 'starter',
        intendedBillingPeriod: 'monthly',
        wizardStep: 4,
      }),
    });
    const initStarter = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refStarter = ((await initStarter.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refStarter, simulatedOutcome: 'success' }),
    });

    // 1. Auth & verification gates
    assert.equal((await fetch(`${baseUrl}/api/v1/analytics/overview`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/marketing/overview`, {
          headers: { Authorization: 'Bearer valid-unverified' },
        })
      ).status,
      403,
    );

    // 2. Explicit cross-tenant resellerId / storeId overrides MUST be rejected with 403
    const crossTenantCalls = [
      fetch(`${baseUrl}/api/v1/analytics/overview?resellerId=uid-reseller-1`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      }),
      fetch(`${baseUrl}/api/v1/analytics/overview?storeId=uid-reseller-1`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      }),
      fetch(`${baseUrl}/api/v1/analytics/smart-profit?resellerId=uid-reseller-1`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      }),
      fetch(`${baseUrl}/api/v1/analytics/simulate-profit`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: 'uid-reseller-1',
          unitCostKobo: 500_000,
          unitSellingPriceKobo: 850_000,
          monthlyUnits: 10,
        }),
      }),
      fetch(`${baseUrl}/api/v1/reports/export?type=pnl&resellerId=uid-reseller-1`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      }),
      fetch(`${baseUrl}/api/v1/marketing/overview?storeId=uid-reseller-1`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      }),
    ];
    for (const res of await Promise.all(crossTenantCalls)) {
      assert.equal(res.status, 403);
      assert.equal(((await res.json()) as { error: { code: string } }).error.code, 'FORBIDDEN_ANALYTICS_TENANT_ACCESS');
    }

    // 3. Invalid / inverted custom date ranges return 400 VALIDATION_ERROR
    for (const badPath of [
      '/api/v1/analytics/overview?preset=custom&startDate=2026-12-20&endDate=2026-12-10',
      '/api/v1/analytics/overview?preset=custom&startDate=not-a-date&endDate=2026-12-10',
      '/api/v1/analytics/smart-profit?preset=custom&startDate=2026-12-20&endDate=2026-12-10',
      '/api/v1/reports/export?type=pnl&preset=custom&startDate=2026-12-10',
      '/api/v1/marketing/overview?preset=custom&startDate=2026-12-20&endDate=2026-12-10',
    ]) {
      const badRes = await fetch(`${baseUrl}${badPath}`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      });
      assert.equal(badRes.status, 400, `Expected 400 for ${badPath}, got ${badRes.status}`);
    }

    // 4. Marketing date-range filtering uses real trackingVisits (returns exact 0 for empty historical window)
    const linkRes = await fetch(`${baseUrl}/api/v1/marketing/links`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Today Promo', campaign: 'dec-today', channel: 'whatsapp' }),
    });
    assert.equal(linkRes.status, 201);
    const { linkId, token } = ((await linkRes.json()) as { link: { linkId: string; token: string } }).link;

    await fetch(`${baseUrl}/api/v1/public/tracking/${token}/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorToken: 'visitor-today-1' }),
    });

    // Inject an older visit doc in Oct 2026 so Today vs Custom window differences are verified
    await db.createDoc(`trackingVisits/visit_${linkId}_2026-10-15_old`, {
      visitId: `visit_${linkId}_2026-10-15_old`,
      linkId,
      resellerId: 'uid-reseller-2',
      token,
      utcDate: '2026-10-15',
    });

    const todayMkt = (await (
      await fetch(`${baseUrl}/api/v1/marketing/overview?preset=today`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as {
      summary: { totalVisits: number; uniqueVisits: number; attributedOrders: number };
      links: Array<{ uniqueVisits: number }>;
    };
    assert.equal(todayMkt.summary.uniqueVisits, 1);
    assert.equal(todayMkt.links[0].uniqueVisits, 1);

    const emptyMkt = (await (
      await fetch(`${baseUrl}/api/v1/marketing/overview?preset=custom&startDate=2025-01-01&endDate=2025-01-05`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as {
      summary: { totalVisits: number; uniqueVisits: number; attributedOrders: number };
      links: Array<{ uniqueVisits: number }>;
    };
    assert.equal(emptyMkt.summary.uniqueVisits, 0);
    assert.equal(emptyMkt.summary.totalVisits, 0);
    assert.equal(emptyMkt.summary.attributedOrders, 0);
    assert.equal(emptyMkt.links[0].uniqueVisits, 0);

    // 5. Smart Profit Engine actually runs reconcileResellerLedger() and catches real discrepancies
    const cleanSmart = (await (
      await fetch(`${baseUrl}/api/v1/analytics/smart-profit?preset=all`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as {
      report: { actualProfit: { reconciledFromLedger: boolean; reconciliation: { errorCount: number } } };
    };
    assert.equal(cleanSmart.report.actualProfit.reconciledFromLedger, true);
    assert.equal(cleanSmart.report.actualProfit.reconciliation.errorCount, 0);

    // Insert an unsettled completed order directly into storage -> must flip reconciledFromLedger to false!
    await db.createDoc('orders/HH-ORD-UNSETTLED-TAMPER', {
      orderId: 'HH-ORD-UNSETTLED-TAMPER',
      storeId: 'uid-reseller-2',
      storeSlug: 'pro-hardening-store',
      storeName: 'Pro Hardening Store',
      resellerId: 'uid-reseller-2',
      customerUid: 'uid-third-1',
      customerName: 'Buyer One',
      customerEmail: 'buyer@example.com',
      productId: 'prod-01',
      productName: 'Business Virtual Number',
      category: 'Virtual numbers',
      subscriptionEligibility: 'starter_and_pro',
      quantity: 1,
      unitSellingPriceKobo: 850_000,
      unitCostKobo: 610_000,
      platformFeeRateBps: 250,
      platformFeeKobo: 21_250,
      gatewayFeeKobo: 22_750,
      gatewayFeeEstimated: true,
      totalFeesKobo: 44_000,
      totalAmountKobo: 850_000,
      totalCostKobo: 610_000,
      feeKobo: 44_000,
      grossMarginKobo: 196_000,
      resellerEarningsKobo: 196_000,
      currency: 'NGN',
      orderStatus: 'completed',
      paymentStatus: 'paid',
      fulfilmentStatus: 'delivered',
      previousOrderStatus: 'fulfilled',
      paymentReference: 'PAY-UNSETTLED',
      fulfilmentReference: 'FUL-UNSETTLED',
      fulfilmentNote: '',
      environment: 'sandbox',
      isDemoOrder: true,
    });

    const brokenSmart = (await (
      await fetch(`${baseUrl}/api/v1/analytics/smart-profit?preset=all`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      })
    ).json()) as {
      report: {
        actualProfit: {
          reconciledFromLedger: boolean;
          reconciliation: { errorCount: number; discrepancies: Array<{ severity: string }> };
        };
        insights: Array<{ id: string }>;
      };
    };
    assert.equal(brokenSmart.report.actualProfit.reconciledFromLedger, false);
    assert.ok(brokenSmart.report.actualProfit.reconciliation.errorCount >= 1);
    assert.ok(brokenSmart.report.insights.some((i) => i.id === 'ledger-reconciliation-discrepancy'));
  });
});

import { SandboxDemoVirtualNumberAdapter } from './virtualNumbersSupplier.ts';

test('M10 Part A & B API integration: Pro-only Smart Profit upgrades, Starter+Pro 138-country Virtual Numbers, supplier cost redaction, idempotency, expiry, recovery, and cancellation', async () => {
  const firestoreClient = createInMemoryFirestore();
  let fakeClockMs = Date.UTC(2026, 11, 18, 12, 0, 0);
  const customVnAdapter = new SandboxDemoVirtualNumberAdapter({
    reservationTtlMs: 20_000,
    nowFn: () => fakeClockMs,
  });

  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
    virtualNumberAdapter: customVnAdapter,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Activate Starter for uid-reseller-1 and Pro for uid-reseller-2
    const initStarter = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refStarter = ((await initStarter.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refStarter, simulatedOutcome: 'success' }),
    });

    const initPro = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refPro = ((await initPro.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refPro, simulatedOutcome: 'success' }),
    });

    // 2. Part A Pro-only gating: Starter gets 403 PRO_PLAN_REQUIRED on Smart Profit & simulator
    const starterSmart = await fetch(`${baseUrl}/api/v1/analytics/smart-profit?preset=30d&granularity=weekly`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(starterSmart.status, 403);
    assert.equal(((await starterSmart.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    const starterSim = await fetch(`${baseUrl}/api/v1/analytics/simulate-profit`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unitCostKobo: 500_000,
        unitSellingPriceKobo: 850_000,
        monthlyUnits: 10,
        targetNetMarginPercent: 25,
      }),
    });
    assert.equal(starterSim.status, 403);

    // Pro succeeds with extra cost + target margin + marketPrice null + 6 panels + weekly trend
    const proSimRes = await fetch(`${baseUrl}/api/v1/analytics/simulate-profit`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unitCostKobo: 500_000,
        unitSellingPriceKobo: 850_000,
        monthlyUnits: 20,
        otherCostPerOrderKobo: 15_000,
        otherCostPerUnitKobo: 5_000,
        targetNetMarginPercent: 28,
      }),
    });
    assert.equal(proSimRes.status, 200);
    const proSimJson = (await proSimRes.json()) as {
      simulation: { monthlyAdjustedNetProfitKobo: number };
      targetScenario: {
        marketPriceKobo: null;
        marketPriceStatus: string;
        recommendedUnitPriceKobo: number;
      };
    };
    assert.equal(proSimJson.targetScenario.marketPriceKobo, null);
    assert.equal(proSimJson.targetScenario.marketPriceStatus, 'not_connected');
    assert.ok(proSimJson.targetScenario.recommendedUnitPriceKobo > 500_000);

    const proSmartRes = await fetch(
      `${baseUrl}/api/v1/analytics/smart-profit?preset=30d&granularity=monthly&otherCostPerOrderKobo=10000&otherCostPerUnitKobo=5000`,
      { headers: { Authorization: 'Bearer valid-other-verified' } },
    );
    assert.equal(proSmartRes.status, 200);
    const proSmartJson = (await proSmartRes.json()) as {
      report: {
        trendAnalysis: { granularity: string };
        productProfitability: { hasInsufficientData: boolean };
        priceRecommendations: Array<{ marketPriceKobo: null; scenarios: unknown[] }>;
        insights: Array<{ sourceType: string; metricBasis: string }>;
      };
    };
    assert.equal(proSmartJson.report.trendAnalysis.granularity, 'monthly');
    assert.equal(proSmartJson.report.productProfitability.hasInsufficientData, true);
    assert.ok(proSmartJson.report.priceRecommendations.every((r) => r.marketPriceKobo === null && r.scenarios.length === 5));
    assert.ok(proSmartJson.report.insights.every((i) => Boolean(i.sourceType) && Boolean(i.metricBasis)));

    // 3. Part B Virtual Numbers directory (>=125 countries, Starter + Pro eligible, strict supplier cost redaction on public/cross-tenant)
    const dirStarterRes = await fetch(`${baseUrl}/api/v1/virtual-numbers/countries?search=Nigeria`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(dirStarterRes.status, 200);
    const dirStarterJson = (await dirStarterRes.json()) as {
      eligibleForVirtualNumbers: boolean;
      effectivePlan: string;
      totalSupportedDirectoryCountries: number;
      items: Array<{ isoCode: string; startingSupplierCostKobo: number | null; startingSellingPriceKobo: number | null }>;
    };
    assert.equal(dirStarterJson.eligibleForVirtualNumbers, true);
    assert.equal(dirStarterJson.effectivePlan, 'starter');
    assert.ok(dirStarterJson.totalSupportedDirectoryCountries >= 125);
    assert.equal(dirStarterJson.items[0].isoCode, 'NG');
    assert.ok(dirStarterJson.items[0].startingSupplierCostKobo !== null);

    // Public endpoints & audience=public & cross-tenant MUST redact startingSupplierCostKobo & supplierCostKobo
    const publicDirRes = await fetch(`${baseUrl}/api/v1/public/virtual-numbers/countries?search=US`);
    assert.equal(publicDirRes.status, 200);
    const publicDirJson = (await publicDirRes.json()) as {
      items: Array<{ startingSupplierCostKobo?: number | null; startingSellingPriceKobo: number | null }>;
    };
    assert.equal(publicDirJson.items[0].startingSupplierCostKobo ?? null, null);
    assert.ok((publicDirJson.items[0].startingSellingPriceKobo ?? 0) > 0);

    const publicAvailRes = await fetch(`${baseUrl}/api/v1/public/virtual-numbers/countries/US/availability`);
    assert.equal(publicAvailRes.status, 200);
    const publicAvailJson = (await publicAvailRes.json()) as {
      summary: { services: Array<{ pricing: { supplierCostKobo: number | null; expectedResellerMarginKobo: number | null } | null }> };
    };
    assert.equal(publicAvailJson.summary.services[0].pricing?.supplierCostKobo, null);
    assert.equal(publicAvailJson.summary.services[0].pricing?.expectedResellerMarginKobo, null);

    // Non-owner checking another store's directory must also get redacted supplier costs
    const crossDirRes = await fetch(
      `${baseUrl}/api/v1/virtual-numbers/countries?storeId=uid-reseller-2&search=US`,
      { headers: { Authorization: 'Bearer valid-reseller-verified' } },
    );
    assert.equal(crossDirRes.status, 200);
    const crossDirJson = (await crossDirRes.json()) as {
      items: Array<{ startingSupplierCostKobo: number | null }>;
    };
    assert.equal(crossDirJson.items[0].startingSupplierCostKobo, null);

    // 4. Reject unavailable, unsupported, and integration-pending corridors on check-availability & checkout
    for (const [isoCode, serviceCode, expectedStatus] of [
      ['GB', 'telegram', 409], // temporarily_unavailable
      ['CA', 'telegram', 422], // unsupported
      ['BR', 'whatsapp_business', 409], // supplier_integration_pending
    ] as const) {
      const checkRes = await fetch(`${baseUrl}/api/v1/virtual-numbers/check-availability`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ isoCode, serviceCode }),
      });
      assert.equal(checkRes.status, 200);
      assert.equal(((await checkRes.json()) as { available: boolean }).available, false);

      const badCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: 'prod-01',
          quantity: 1,
          idempotencyKey: `bad_${isoCode}_${serviceCode}`,
          virtualNumberSelection: { isoCode, serviceCode },
        }),
      });
      assert.equal(badCheckout.status, expectedStatus);
    }

    // 5. Starter checkout with US Virtual Number + idempotencyKey deduplication + conflict
    const vnOrder1Res = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prod-01',
        quantity: 1,
        idempotencyKey: 'vn-checkout-key-1',
        virtualNumberSelection: { isoCode: 'US', serviceCode: 'whatsapp_business', numberType: 'local' },
      }),
    });
    assert.equal(vnOrder1Res.status, 201);
    const vnOrder1 = ((await vnOrder1Res.json()) as {
      order: { orderId: string; virtualNumberSelection?: { isoCode: string; reservationId: string } };
    }).order;
    assert.equal(vnOrder1.virtualNumberSelection?.isoCode, 'US');
    assert.ok(vnOrder1.virtualNumberSelection?.reservationId);

    // Identical retry with same idempotencyKey returns existing order cleanly (no duplicate order/allocation)
    const vnReplayRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prod-01',
        quantity: 1,
        idempotencyKey: 'vn-checkout-key-1',
        virtualNumberSelection: { isoCode: 'US', serviceCode: 'whatsapp_business', numberType: 'local' },
      }),
    });
    assert.equal(vnReplayRes.status, 200);
    const vnReplayJson = (await vnReplayRes.json()) as {
      idempotent: boolean;
      order: { orderId: string };
    };
    assert.equal(vnReplayJson.idempotent, true);
    assert.equal(vnReplayJson.order.orderId, vnOrder1.orderId);

    // Different payload with SAME idempotencyKey returns 409 IDEMPOTENCY_KEY_CONFLICT
    const vnConflictRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prod-01',
        quantity: 2,
        idempotencyKey: 'vn-checkout-key-1',
        virtualNumberSelection: { isoCode: 'US', serviceCode: 'whatsapp_business', numberType: 'local' },
      }),
    });
    assert.equal(vnConflictRes.status, 409);

    // Different idempotencyKey for SAME active US corridor blocks duplicate allocation (409)
    const dupAllocRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prod-01',
        quantity: 1,
        idempotencyKey: 'vn-checkout-key-2',
        virtualNumberSelection: { isoCode: 'US', serviceCode: 'whatsapp_business', numberType: 'local' },
      }),
    });
    assert.equal(dupAllocRes.status, 409);
    assert.equal(
      ((await dupAllocRes.json()) as { error: { code: string } }).error.code,
      'DUPLICATE_VIRTUAL_NUMBER_ALLOCATION',
    );

    // 6. Reservation expiry rejects late payment verification, while cancel releases reservation
    fakeClockMs += 30_000;
    const lateVerify = await fetch(`${baseUrl}/api/v1/orders/${vnOrder1.orderId}/verify-payment`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ simulatedOutcome: 'paid' }),
    });
    assert.equal(lateVerify.status, 409);
    assert.equal(((await lateVerify.json()) as { error: { code: string } }).error.code, 'RESERVATION_EXPIRED');

    // Fresh GB WhatsApp order -> cancel before live activation -> allows new GB order -> pay -> transition processing -> cancel blocked (409)
    const gbOrderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prod-01',
        quantity: 1,
        idempotencyKey: 'vn-gb-1',
        virtualNumberSelection: { isoCode: 'GB', serviceCode: 'whatsapp_business' },
      }),
    });
    assert.equal(gbOrderRes.status, 201);
    const gbOrderId = ((await gbOrderRes.json()) as { order: { orderId: string } }).order.orderId;

    const cxlRes = await fetch(`${baseUrl}/api/v1/orders/${gbOrderId}/virtual-number/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Changed mind before activation' }),
    });
    assert.equal(cxlRes.status, 200);
    assert.equal(((await cxlRes.json()) as { order: { orderStatus: string } }).order.orderStatus, 'failed');

    // Non-virtual-number order compatibility (prod-02 without virtualNumberSelection works identically)
    const legacyStyleOrderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-02', quantity: 1 }),
    });
    assert.equal(legacyStyleOrderRes.status, 201);
  });
});

test('Introductory 15% first-month promo enforces server-only pricing, blocks re-registration/cancellation abuse, preserves renewals, and keeps quarterly/yearly unchanged', async () => {
  const firestore = createInMemoryFirestore();
  const verifyToken: VerifyTokenFn = async (token) => {
    if (token === 'token-starter-new') {
      return { uid: 'uid-starter-1', email: 'new.starter@example.com', emailVerified: true, name: 'Starter One', idToken: token };
    }
    if (token === 'token-pro-new') {
      return { uid: 'uid-pro-1', email: 'jane.doe@gmail.com', emailVerified: true, name: 'Pro One', idToken: token };
    }
    if (token === 'token-pro-reregister') {
      return { uid: 'uid-pro-2', email: 'janedoe+retry@googlemail.com', emailVerified: true, name: 'Pro Retry', idToken: token };
    }
    throw new ApiHttpError(401, 'AUTH_TOKEN_INVALID', 'Invalid token');
  };

  const app = createServerApp({ nodeEnv: 'test', verifyToken, firestoreClient: firestore });
  await withTestServer(app, async (baseUrl) => {
    // 1. Eligible Starter monthly subscriber receives 15% off automatically (₦4,250 = 425000 kobo)
    const me1 = await fetch(`${baseUrl}/api/v1/subscriptions/me`, {
      headers: { Authorization: 'Bearer token-starter-new' },
    });
    assert.equal(me1.status, 200);
    const me1Json = (await me1.json()) as {
      introPromo: {
        eligible: boolean;
        alreadyRedeemed: boolean;
        starter: { amountKobo: number; originalAmountKobo: number; discountAmountKobo: number; renewalAmountKobo: number };
        pro: { amountKobo: number; originalAmountKobo: number; discountAmountKobo: number; renewalAmountKobo: number };
      };
    };
    assert.equal(me1Json.introPromo.eligible, true);
    assert.equal(me1Json.introPromo.alreadyRedeemed, false);
    assert.equal(me1Json.introPromo.starter.amountKobo, 425000);
    assert.equal(me1Json.introPromo.starter.originalAmountKobo, 500000);
    assert.equal(me1Json.introPromo.starter.discountAmountKobo, 75000);
    assert.equal(me1Json.introPromo.starter.renewalAmountKobo, 500000);
    assert.equal(me1Json.introPromo.pro.amountKobo, 1530000);
    assert.equal(me1Json.introPromo.pro.originalAmountKobo, 1800000);
    assert.equal(me1Json.introPromo.pro.discountAmountKobo, 270000);
    assert.equal(me1Json.introPromo.pro.renewalAmountKobo, 1800000);

    // 2. Forged frontend discount/amount fields are completely ignored
    const starterInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-starter-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: 'starter',
        billingPeriod: 'monthly',
        channel: 'card',
        amountKobo: 100,
        discountAmountKobo: 499900,
        introPromoApplied: true,
      }),
    });
    assert.equal(starterInit.status, 201);
    const starterInitJson = (await starterInit.json()) as {
      payment: {
        reference: string;
        amountKobo: number;
        originalAmountKobo: number;
        discountAmountKobo: number;
        renewalAmountKobo: number;
        introPromoApplied: boolean;
        introPromoCode: string;
      };
    };
    assert.equal(starterInitJson.payment.amountKobo, 425000);
    assert.equal(starterInitJson.payment.originalAmountKobo, 500000);
    assert.equal(starterInitJson.payment.discountAmountKobo, 75000);
    assert.equal(starterInitJson.payment.renewalAmountKobo, 500000);
    assert.equal(starterInitJson.payment.introPromoApplied, true);
    assert.equal(starterInitJson.payment.introPromoCode, 'FIRST_MONTH_15');

    // Second concurrent pending promo attempt for same Starter user before paying #1
    const starterInitDup = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-starter-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: 'starter',
        billingPeriod: 'monthly',
        channel: 'bank_transfer',
      }),
    });
    assert.equal(starterInitDup.status, 201);
    const starterInitDupRef = ((await starterInitDup.json()) as { payment: { reference: string } }).payment.reference;

    // Verify first payment succeeds and redeems promo atomically
    const verify1 = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-starter-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: starterInitJson.payment.reference, simulatedOutcome: 'success' }),
    });
    assert.equal(verify1.status, 200);
    const verify1Json = (await verify1.json()) as {
      subscription: { amountKobo: number; renewalAmountKobo: number; introPromoRedeemed: boolean; liveBillingActive: boolean };
      introPromo: { eligible: boolean; alreadyRedeemed: boolean };
    };
    assert.equal(verify1Json.subscription.amountKobo, 425000);
    assert.equal(verify1Json.subscription.renewalAmountKobo, 500000);
    assert.equal(verify1Json.subscription.introPromoRedeemed, true);
    assert.equal(verify1Json.subscription.liveBillingActive, false);
    assert.equal(verify1Json.introPromo.eligible, false);
    assert.equal(verify1Json.introPromo.alreadyRedeemed, true);

    // Verifying the second concurrent pending discounted reference is blocked with 409 INTRO_PROMO_ALREADY_REDEEMED
    const verifyDup = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-starter-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: starterInitDupRef, simulatedOutcome: 'success' }),
    });
    assert.equal(verifyDup.status, 409);
    assert.equal(((await verifyDup.json()) as { error: { code: string } }).error.code, 'INTRO_PROMO_ALREADY_REDEEMED');

    // Simulate cancellation; next monthly payment must charge full normal price (500000 kobo)
    await firestore.updateDocFields('subscriptions/uid-starter-1', { status: 'cancelled' });
    const starterRenewInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-starter-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    assert.equal(starterRenewInit.status, 201);
    const starterRenewJson = (await starterRenewInit.json()) as {
      payment: { reference: string; amountKobo: number; discountAmountKobo: number; introPromoApplied: boolean };
    };
    assert.equal(starterRenewJson.payment.amountKobo, 500000);
    assert.equal(starterRenewJson.payment.discountAmountKobo, 0);
    assert.equal(starterRenewJson.payment.introPromoApplied, false);

    // 3. Pro: failed first attempt does NOT consume promo; retry gets ₦15,300 (1530000 kobo)
    const proFailInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const proFailRef = ((await proFailInit.json()) as { payment: { reference: string } }).payment.reference;
    const proFailVerify = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: proFailRef, simulatedOutcome: 'failed' }),
    });
    assert.equal(proFailVerify.status, 200);

    // Quarterly & Yearly do NOT stack the 15% promo even while still eligible
    const proQ = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'quarterly', channel: 'card' }),
    });
    const proQJson = (await proQ.json()) as { payment: { amountKobo: number; introPromoApplied: boolean } };
    assert.equal(proQJson.payment.amountKobo, 4860000);
    assert.equal(proQJson.payment.introPromoApplied, false);

    const proY = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'yearly', channel: 'card' }),
    });
    const proYJson = (await proY.json()) as { payment: { amountKobo: number; introPromoApplied: boolean } };
    assert.equal(proYJson.payment.amountKobo, 18000000);
    assert.equal(proYJson.payment.introPromoApplied, false);

    // Retry Pro monthly -> STILL gets 15% off (1530000 kobo)
    const proRetryInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const proRetryJson = (await proRetryInit.json()) as {
      payment: { reference: string; amountKobo: number; renewalAmountKobo: number; introPromoApplied: boolean };
    };
    assert.equal(proRetryJson.payment.amountKobo, 1530000);
    assert.equal(proRetryJson.payment.renewalAmountKobo, 1800000);
    assert.equal(proRetryJson.payment.introPromoApplied, true);

    const proRetryVerify = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-new', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: proRetryJson.payment.reference, simulatedOutcome: 'success' }),
    });
    assert.equal(proRetryVerify.status, 200);

    // 4. Re-registration under a brand-new UID with same canonical Gmail address is blocked from repeating promo
    const reregMe = await fetch(`${baseUrl}/api/v1/subscriptions/me`, {
      headers: { Authorization: 'Bearer token-pro-reregister' },
    });
    assert.equal(reregMe.status, 200);
    const reregMeJson = (await reregMe.json()) as { introPromo: { eligible: boolean; alreadyRedeemed: boolean } };
    assert.equal(reregMeJson.introPromo.eligible, false);
    assert.equal(reregMeJson.introPromo.alreadyRedeemed, true);

    const reregInit = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-reregister', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const reregInitJson = (await reregInit.json()) as {
      payment: { amountKobo: number; discountAmountKobo: number; introPromoApplied: boolean };
    };
    assert.equal(reregInitJson.payment.amountKobo, 1800000);
    assert.equal(reregInitJson.payment.discountAmountKobo, 0);
    assert.equal(reregInitJson.payment.introPromoApplied, false);

    // 5. Legacy payment record without introPromoApplied still verifies cleanly at standard monthly amount
    const legacyRef = 'HH-SUB-LEGACY-0001';
    await firestore.createDoc(`subscriptionPayments/${legacyRef}`, {
      reference: legacyRef,
      uid: 'uid-pro-reregister',
      planId: 'starter',
      billingPeriod: 'monthly',
      channel: 'card',
      provider: 'paystack',
      environment: 'sandbox',
      liveChargeExecuted: false,
      currency: 'NGN',
      amountKobo: 500000,
      status: 'pending',
      idempotencyKey: 'legacy-idem-01',
      serverVerified: false,
      serverProof: '',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      verifiedAt: '',
    });
    await firestore.updateDocFields(`subscriptionPayments/${legacyRef}`, { uid: 'uid-pro-2' });
    const legacyVerify = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-pro-reregister', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: legacyRef, simulatedOutcome: 'success' }),
    });
    assert.equal(legacyVerify.status, 200);
    const legacyVerifyJson = (await legacyVerify.json()) as {
      subscription: { amountKobo: number; introPromoApplied: boolean };
    };
    assert.equal(legacyVerifyJson.subscription.amountKobo, 500000);
    assert.equal(legacyVerifyJson.subscription.introPromoApplied, false);
  });
});

test('M11 Phase 1: unified /admins/{uid} RBAC, supplier approval enforcement, suspension cascade preserving orders, betting rejection, and audit rules', async () => {
  const firestore = createInMemoryFirestore();
  const verifyToken: VerifyTokenFn = async (token) => {
    if (token === 'm11-spoofed-role') {
      return { uid: 'uid-spoofed-role', email: 'spoofed@example.com', emailVerified: true, name: 'Spoofed', idToken: token };
    }
    if (token === 'm11-bad-marker') {
      return { uid: 'uid-bad-marker', email: 'badmarker@example.com', emailVerified: true, name: 'Bad Marker', idToken: token };
    }
    if (token === 'm11-valid-marker') {
      return { uid: 'uid-valid-marker', email: 'opsadmin@example.com', emailVerified: true, name: 'Ops Admin', idToken: token };
    }
    if (token === 'm11-bootstrap') {
      return { uid: 'uid-bootstrap', email: 'abdullahimoyo66@gmail.com', emailVerified: true, name: 'Bootstrap Admin', idToken: token };
    }
    if (token === 'm11-supplier') {
      return { uid: 'uid-m11-sup', email: 'gaming-supplier@example.com', emailVerified: true, name: 'Gaming Supplier', idToken: token };
    }
    if (token === 'm11-bet-supplier') {
      return { uid: 'uid-m11-bet', email: 'bet@example.com', emailVerified: true, name: 'Bet Sup', idToken: token };
    }
    if (token === 'm11-buyer') {
      return { uid: 'uid-m11-buyer', email: 'buyer-m11@example.com', emailVerified: true, name: 'Buyer', idToken: token };
    }
    throw new ApiHttpError(401, 'AUTH_TOKEN_INVALID', 'Invalid token');
  };

  // Seed user docs & admin markers
  await firestore.createDoc('users/uid-spoofed-role', { uid: 'uid-spoofed-role', role: 'admin', email: 'spoofed@example.com' });
  await firestore.createDoc('admins/uid-bad-marker', { uid: 'someone-else', grantedAt: 'not-a-date' });
  await firestore.createDoc('admins/uid-valid-marker', { uid: 'uid-valid-marker', grantedAt: '2026-12-01T00:00:00.000Z' });
  // Seed active Pro store + subscription for buyer checkout
  await firestore.createDoc('stores/uid-m11-buyer', {
    storeId: 'uid-m11-buyer',
    ownerUid: 'uid-m11-buyer',
    storeName: 'M11 Gaming Store',
    storeSlug: 'm11-gaming',
    defaultMarkupPercent: 40,
  });
  await firestore.createDoc('subscriptions/uid-m11-buyer', {
    uid: 'uid-m11-buyer',
    planId: 'pro',
    billingPeriod: 'monthly',
    status: 'active',
    currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    liveBillingActive: false,
  });

  const app = createServerApp({ nodeEnv: 'test', verifyToken, firestoreClient: firestore });
  await withTestServer(app, async (baseUrl) => {
    // 1. Spoofed users/{uid}.role='admin' WITHOUT /admins/{uid} marker is DENIED
    const spoofedMe = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer m11-spoofed-role' },
    });
    assert.equal(spoofedMe.status, 200);
    const spoofedMeJson = (await spoofedMe.json()) as { isAdmin: boolean; adminAuthority: string };
    assert.equal(spoofedMeJson.isAdmin, false);
    assert.equal(spoofedMeJson.adminAuthority, 'none');

    const spoofedAdminRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer m11-spoofed-role' },
    });
    assert.equal(spoofedAdminRes.status, 403);
    assert.equal(((await spoofedAdminRes.json()) as { error: { code: string } }).error.code, 'FORBIDDEN_ADMIN_ONLY');

    // 2. Malformed /admins/{uid} marker is DENIED
    const badMarkerRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer m11-bad-marker' },
    });
    assert.equal(badMarkerRes.status, 403);

    // 3. Valid /admins/{uid} marker is GRANTED with source 'admin_marker'
    const validMarkerRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer m11-valid-marker' },
    });
    assert.equal(validMarkerRes.status, 200);
    const validMarkerJson = (await validMarkerRes.json()) as { adminAuthority: string; hasAdminMarker: boolean };
    assert.equal(validMarkerJson.adminAuthority, 'admin_marker');
    assert.equal(validMarkerJson.hasAdminMarker, true);

    // 4. Bootstrap admin fallback prevents lockout when marker not yet seeded
    const bootRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: 'Bearer m11-bootstrap' },
    });
    assert.equal(bootRes.status, 200);
    const bootJson = (await bootRes.json()) as { adminAuthority: string; hasAdminMarker: boolean };
    assert.equal(bootJson.adminAuthority, 'bootstrap_email');
    assert.equal(bootJson.hasAdminMarker, false);

    // 5. Betting supplier registration is BLOCKED on backend
    const betSupRes = await fetch(`${baseUrl}/api/v1/suppliers/register`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-bet-supplier', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: 'Bet9ja Instant Funding Hub',
        contactEmail: 'bet@example.com',
        contactPhone: '+2348000000000',
        categoriesSupported: ['Digital gift cards'],
        complianceAttestationAccepted: true,
      }),
    });
    assert.equal(betSupRes.status, 400);
    assert.equal(((await betSupRes.json()) as { error: { code: string } }).error.code, 'POLICY_VIOLATION');

    // 6. Legitimate gaming supplier registers & gets approved by valid-marker admin
    const supReg = await fetch(`${baseUrl}/api/v1/suppliers/register`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-supplier', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: 'Authorised Gaming Distribution NG',
        contactEmail: 'gaming-supplier@example.com',
        contactPhone: '+2348011111111',
        categoriesSupported: ['Gaming products'],
        complianceAttestationAccepted: true,
      }),
    });
    assert.equal(supReg.status, 201);

    const supApprove = await fetch(`${baseUrl}/api/v1/admin/suppliers/uid-m11-sup/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-valid-marker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved', reviewNotes: 'Verified partner.' }),
    });
    assert.equal(supApprove.status, 200);

    // 7. Approved supplier submitting betting product (including obfuscated metadata) is BLOCKED
    const betProdRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-supplier', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prepaid Credit Voucher',
        description: 'Fast instant voucher delivery.',
        category: 'Gaming products',
        supplierCostKobo: 500000,
        suggestedSellingPriceKobo: 700000,
        metadata: { target: '1-x-B3t', purpose: 'sports betting wallet' },
      }),
    });
    assert.equal(betProdRes.status, 400);
    assert.equal(((await betProdRes.json()) as { error: { code: string } }).error.code, 'POLICY_VIOLATION');

    // 8. Legitimate CODM CP Top-Up submission succeeds & admin approves
    const codmSub = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-supplier', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'CODM 880 CP Official Top-Up',
        description: 'Authorised Call of Duty Mobile CP voucher pack.',
        category: 'Gaming products',
        supplierCostKobo: 600000,
        suggestedSellingPriceKobo: 840000,
      }),
    });
    assert.equal(codmSub.status, 201);
    const codmProdId = ((await codmSub.json()) as { product: { productId: string } }).product.productId;

    const prodApprove = await fetch(`${baseUrl}/api/v1/admin/products/${codmProdId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-valid-marker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Approved CODM listing.' }),
    });
    assert.equal(prodApprove.status, 200);

    // 9. Buyer places an order before suspension (captures immutable Option A kobo snapshot)
    const orderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: codmProdId, quantity: 1 }),
    });
    assert.equal(orderRes.status, 201);
    const orderBefore = ((await orderRes.json()) as {
      order: { orderId: string; totalAmountKobo: number; platformFeeKobo: number; gatewayFeeKobo: number; resellerEarningsKobo: number };
    }).order;
    assert.equal(orderBefore.totalAmountKobo, 840000);
    assert.equal(orderBefore.platformFeeKobo, 21000); // exact 2.5%

    // 10. Non-admin cannot suspend supplier
    const unauthSuspend = await fetch(`${baseUrl}/api/v1/admin/suppliers/uid-m11-sup/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-spoofed-role', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Unauthorized attempt.' }),
    });
    assert.equal(unauthSuspend.status, 403);

    // 11. Admin suspends supplier -> active listing cascades to draft, new orders blocked, historical order untouched
    const suspendRes = await fetch(`${baseUrl}/api/v1/admin/suppliers/uid-m11-sup/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-valid-marker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'suspended', reviewNotes: 'Compliance SLA audit hold.' }),
    });
    assert.equal(suspendRes.status, 200);
    const suspendJson = (await suspendRes.json()) as { deactivatedProductCount: number; affectedProductIds: string[] };
    assert.equal(suspendJson.deactivatedProductCount, 1);
    assert.deepEqual(suspendJson.affectedProductIds, [codmProdId]);

    const pausedProductDoc = await firestore.getDoc(`products/${codmProdId}`, 'm11-valid-marker');
    assert.equal(pausedProductDoc?.status, 'draft');

    // New order for suspended supplier's paused listing is blocked
    const blockedOrderRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-buyer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: codmProdId, quantity: 1 }),
    });
    assert.equal(blockedOrderRes.status, 404);

    // Historical order snapshot remains intact
    const orderAfter = await firestore.getDoc(`orders/${orderBefore.orderId}`, 'm11-buyer');
    assert.equal(orderAfter?.totalAmountKobo, orderBefore.totalAmountKobo);
    assert.equal(orderAfter?.platformFeeKobo, orderBefore.platformFeeKobo);
    assert.equal(orderAfter?.gatewayFeeKobo, orderBefore.gatewayFeeKobo);
    assert.equal(orderAfter?.resellerEarningsKobo, orderBefore.resellerEarningsKobo);

    // 12. Re-activating product while supplier is suspended is BLOCKED (409 SUPPLIER_NOT_APPROVED) + audit logged
    const reactivateBlocked = await fetch(`${baseUrl}/api/v1/admin/products/${codmProdId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer m11-valid-marker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Attempted premature activation.' }),
    });
    assert.equal(reactivateBlocked.status, 409);
    assert.equal(((await reactivateBlocked.json()) as { error: { code: string } }).error.code, 'SUPPLIER_NOT_APPROVED');

    const auditRows = await firestore.runQuery({ collectionId: 'auditLogs', limit: 50 }, 'm11-valid-marker');
    const actions = auditRows.map((r) => String(r.data.action));
    assert.ok(actions.includes('admin_supplier_suspended'));
    assert.ok(actions.includes('admin_product_activation_blocked'));
    const suspendLog = auditRows.find((r) => r.data.action === 'admin_supplier_suspended');
    assert.ok(String(suspendLog?.data.summary).includes('Compliance SLA audit hold.'));
    assert.ok(String(suspendLog?.data.summary).includes(codmProdId));
  });

  // 13. Static assertions verifying firestore.rules hardens admin markers, audit log prefixes, and product activation
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  assert.ok(rulesText.includes('function hasValidAdminMarker()'));
  assert.ok(rulesText.includes("data.uid == request.auth.uid"));
  assert.ok(rulesText.includes("data.grantedAt is timestamp"));
  assert.ok(rulesText.includes("!incoming().action.matches('^(admin|platform|system|ledger_admin)_.*')"));
  assert.ok(rulesText.includes("get(/databases/$(database)/documents/suppliers/$(existing().supplierId)).data.approvalStatus == 'approved'"));
});

test('Phase 1 & 2 SEO: robots.txt crawlability, sitemap.xml, metadata, canonicals, JSON-LD, X-Robots-Tag, and HTTP 404', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-seo-dist-'));
  fs.writeFileSync(
    path.join(tempDist, 'index.html'),
    '<!doctype html><html><head><title>Old Title</title><meta name="description" content="Old" /><meta property="og:title" content="Old OG" /><meta name="twitter:card" content="summary" /></head><body>SPA_OK</body></html>',
  );
  fs.writeFileSync(path.join(tempDist, 'asset.txt'), 'ASSET_OK');

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      appUrl: 'https://hustlehub.example',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      // 1. Stage 1: robots.txt keeps Disallow: /api/ and allows private HTML routes so crawlers can read noindex
      const robotsRes = await fetch(`${baseUrl}/robots.txt`);
      assert.equal(robotsRes.status, 200);
      assert.match(robotsRes.headers.get('content-type') ?? '', /^text\/plain/i);
      const robotsText = await robotsRes.text();
      assert.match(robotsText, /User-agent:\s*\*/);
      assert.match(robotsText, /Allow:\s*\//);
      assert.match(robotsText, /Disallow:\s*\/api\//);
      for (const privateHtmlPath of [
        '/login',
        '/signup',
        '/verify-email',
        '/forgot-password',
        '/reset-password',
        '/onboarding',
        '/checkout',
        '/dashboard',
        '/store-builder',
        '/marketplace',
        '/orders',
        '/admin',
      ]) {
        assert.equal(
          new RegExp(`Disallow:\\s*${privateHtmlPath}\\b`).test(robotsText),
          false,
          `robots.txt must not block ${privateHtmlPath} so noindex can be discovered`,
        );
      }
      assert.match(robotsText, /Sitemap:\s*https:\/\/hustlehub\.example\/sitemap\.xml/);

      // 2. sitemap.xml contains only public indexable routes (10 Phase 3A–3D public routes)
      const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
      assert.equal(sitemapRes.status, 200);
      assert.match(sitemapRes.headers.get('content-type') ?? '', /xml/i);
      const sitemapText = await sitemapRes.text();
      assert.match(sitemapText, /<urlset\b/);
      for (const expectedLoc of [
        'https://hustlehub.example/',
        'https://hustlehub.example/pricing',
        'https://hustlehub.example/about',
        'https://hustlehub.example/help',
        'https://hustlehub.example/contact',
        'https://hustlehub.example/virtual-numbers',
        'https://hustlehub.example/airtime-data',
        'https://hustlehub.example/gift-cards',
        'https://hustlehub.example/gaming',
        'https://hustlehub.example/usa-esim',
      ]) {
        assert.match(sitemapText, new RegExp(`<loc>${expectedLoc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc>`));
      }
      assert.equal((sitemapText.match(/<url>/g) ?? []).length, 10);
      for (const excluded of [
        '/terms',
        '/privacy',
        '/refund-policy',
        '/acceptable-use',
        '/social-media-services',
        '/login',
        '/signup',
        '/dashboard',
        '/admin',
        '/checkout',
        '/marketplace',
        '/orders',
        '/api',
      ]) {
        assert.equal(sitemapText.includes(excluded), false, `sitemap.xml must exclude ${excluded}`);
      }

      // 3. Homepage stays indexable with deduplicated metadata, canonical URL (stripping tracking query params), OG/Twitter cards, and valid JSON-LD
      const homeRes = await fetch(`${baseUrl}/?utm_source=test&fbclid=123`);
      assert.equal(homeRes.status, 200);
      assert.equal(homeRes.headers.get('x-robots-tag'), null);
      const homeHtml = await homeRes.text();
      assert.match(homeHtml, /SPA_OK/);
      assert.equal((homeHtml.match(/<title>/gi) ?? []).length, 1);
      assert.equal((homeHtml.match(/name="description"/gi) ?? []).length, 1);
      assert.equal((homeHtml.match(/rel="canonical"/gi) ?? []).length, 1);
      assert.equal((homeHtml.match(/property="og:title"/gi) ?? []).length, 1);
      assert.equal((homeHtml.match(/name="twitter:card"/gi) ?? []).length, 1);
      assert.match(homeHtml, /<meta name="robots" content="index, follow"\s*\/>/);
      assert.match(homeHtml, /<link rel="canonical" href="https:\/\/hustlehub\.example\/"\s*\/>/);
      assert.match(homeHtml, /<meta property="og:url" content="https:\/\/hustlehub\.example\/"\s*\/>/);
      assert.match(homeHtml, /<meta property="og:image" content="https:\/\/hustlehub\.example\/og-image\.png"\s*\/>/);
      assert.match(homeHtml, /<meta name="twitter:card" content="summary_large_image"\s*\/>/);
      assert.match(homeHtml, /<meta name="twitter:image" content="https:\/\/hustlehub\.example\/og-image\.png"\s*\/>/);
      assert.equal(homeHtml.includes('utm_source'), false);
      assert.equal(homeHtml.includes('fbclid'), false);

      // Parse and validate Schema.org JSON-LD graph
      const jsonLdMatch = homeHtml.match(/<script id="hh-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(jsonLdMatch, 'Expected JSON-LD script on homepage');
      const parsed = JSON.parse(jsonLdMatch[1]) as {
        '@graph': Array<Record<string, unknown>>;
      };
      const types = parsed['@graph'].map((n) => n['@type']);
      assert.ok(types.includes('Organization'));
      assert.ok(types.includes('WebSite'));
      assert.ok(types.includes('SoftwareApplication'));
      assert.ok(types.includes('FAQPage'));
      const software = parsed['@graph'].find((n) => n['@type'] === 'SoftwareApplication') as {
        offers: Array<{ price: string; priceCurrency: string; description: string }>;
        aggregateRating?: unknown;
      };
      assert.equal(software.aggregateRating, undefined);
      assert.equal(software.offers.length, 2);
      assert.equal(software.offers[0].price, '5000');
      assert.equal(software.offers[0].priceCurrency, 'NGN');
      assert.match(software.offers[0].description, /₦4,250/);
      assert.equal(software.offers[1].price, '18000');
      assert.equal(software.offers[1].priceCurrency, 'NGN');
      assert.match(software.offers[1].description, /₦15,300/);
      const faq = parsed['@graph'].find((n) => n['@type'] === 'FAQPage') as {
        mainEntity: Array<{ '@type': string; name: string; acceptedAnswer: { text: string } }>;
      };
      assert.equal(faq.mainEntity.length, 7);

      // 4. Static assets still serve cleanly with HTTP 200
      const assetRes = await fetch(`${baseUrl}/asset.txt`);
      assert.equal(assetRes.status, 200);
      assert.equal(await assetRes.text(), 'ASSET_OK');

      // 5. Private, auth, admin, and tracking-link orders routes return 200 with noindex, nofollow, NO canonical, NO og:url, NO JSON-LD
      for (const privatePath of ['/login', '/dashboard', '/admin', '/orders?store=alpha-store&trk=tok-1']) {
        const privRes = await fetch(`${baseUrl}${privatePath}`);
        assert.equal(privRes.status, 200, `Expected 200 for ${privatePath}`);
        assert.equal(privRes.headers.get('x-robots-tag'), 'noindex, nofollow');
        const privHtml = await privRes.text();
        assert.match(privHtml, /<meta name="robots" content="noindex, nofollow"\s*\/>/);
        assert.equal(privHtml.includes('rel="canonical"'), false);
        assert.equal(privHtml.includes('property="og:url"'), false);
        assert.equal(privHtml.includes('id="hh-jsonld"'), false);
      }

      // 6. All /api responses (200 and 404 JSON) carry X-Robots-Tag: noindex, nofollow
      const apiHealthRes = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(apiHealthRes.status, 200);
      assert.equal(apiHealthRes.headers.get('x-robots-tag'), 'noindex, nofollow');

      const apiNotFoundRes = await fetch(`${baseUrl}/api/v1/does-not-exist`);
      assert.equal(apiNotFoundRes.status, 404);
      assert.equal(apiNotFoundRes.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.match(apiNotFoundRes.headers.get('content-type') ?? '', /application\/json/i);

      // 7. Unknown non-API routes return true HTTP 404 with noindex, nofollow and no canonical
      const unknownRes = await fetch(`${baseUrl}/nonexistent-route`);
      assert.equal(unknownRes.status, 404);
      assert.equal(unknownRes.headers.get('x-robots-tag'), 'noindex, nofollow');
      const unknownHtml = await unknownRes.text();
      assert.match(unknownHtml, /SPA_OK/);
      assert.match(unknownHtml, /<meta name="robots" content="noindex, nofollow"\s*\/>/);
      assert.equal(unknownHtml.includes('rel="canonical"'), false);
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }

  // 8. Static check: public MarketingFooter does not expose /admin or stale Milestone 1.3 copy
  const footerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/MarketingFooter.tsx'),
    'utf-8',
  );
  assert.equal(footerSource.includes('to="/admin"'), false);
  assert.equal(footerSource.includes('Milestone 1.3'), false);
});

test('Phase 3A: /pricing, /about, /help SEO metadata, JSON-LD graphs, internal links, and outdated copy cleanup', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-phase3a-dist-'));
  fs.writeFileSync(
    path.join(tempDist, 'index.html'),
    '<!doctype html><html><head><title>Placeholder</title></head><body>SPA_OK</body></html>',
  );

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      appUrl: 'https://hustlehub.example',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      const seenTitles = new Set<string>();
      const seenDescriptions = new Set<string>();

      const expectations: Array<{
        route: string;
        query: string;
        expectedTypes: string[];
      }> = [
        {
          route: '/',
          query: '',
          expectedTypes: ['Organization', 'WebSite', 'SoftwareApplication', 'FAQPage'],
        },
        {
          route: '/pricing',
          query: '?utm_source=test',
          expectedTypes: ['Organization', 'BreadcrumbList', 'WebPage', 'SoftwareApplication', 'FAQPage'],
        },
        {
          route: '/about',
          query: '?ref=footer',
          expectedTypes: ['Organization', 'BreadcrumbList', 'AboutPage'],
        },
        {
          route: '/help',
          query: '?topic=fees',
          expectedTypes: ['Organization', 'BreadcrumbList', 'FAQPage'],
        },
      ];

      for (const item of expectations) {
        const res = await fetch(`${baseUrl}${item.route}${item.query}`);
        assert.equal(res.status, 200, `Expected 200 for ${item.route}`);
        assert.equal(res.headers.get('x-robots-tag'), null);
        const html = await res.text();
        assert.match(html, /<meta name="robots" content="index, follow"\s*\/>/);

        const expectedCanonical = `https://hustlehub.example${item.route === '/' ? '/' : item.route}`;
        assert.match(
          html,
          new RegExp(`<link rel="canonical" href="${expectedCanonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s*\\/>`),
        );
        assert.match(
          html,
          new RegExp(`<meta property="og:url" content="${expectedCanonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s*\\/>`),
        );
        assert.match(html, /<meta name="twitter:card" content="summary_large_image"\s*\/>/);
        assert.equal(html.includes('utm_source'), false);

        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
        assert.ok(titleMatch && descMatch);
        assert.equal(seenTitles.has(titleMatch[1]), false, `Duplicate title on ${item.route}`);
        assert.equal(
          seenDescriptions.has(descMatch[1]),
          false,
          `Duplicate description on ${item.route}`,
        );
        seenTitles.add(titleMatch[1]);
        seenDescriptions.add(descMatch[1]);

        const jsonLdMatch = html.match(/<script id="hh-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
        assert.ok(jsonLdMatch, `Missing JSON-LD on ${item.route}`);
        const parsed = JSON.parse(jsonLdMatch[1]) as { '@graph': Array<Record<string, unknown>> };
        const graphTypes = parsed['@graph'].map((node) => String(node['@type']));
        for (const expectedType of item.expectedTypes) {
          assert.ok(
            graphTypes.includes(expectedType),
            `Expected ${expectedType} in JSON-LD on ${item.route}, got ${graphTypes.join(', ')}`,
          );
        }

        if (item.route === '/pricing') {
          const software = parsed['@graph'].find((n) => n['@type'] === 'SoftwareApplication') as {
            offers: Array<{ price: string; priceCurrency: string }>;
          };
          assert.equal(software.offers[0].price, '5000');
          assert.equal(software.offers[1].price, '18000');
        }
        if (item.route === '/help') {
          const faq = parsed['@graph'].find((n) => n['@type'] === 'FAQPage') as {
            mainEntity: Array<unknown>;
          };
          assert.equal(faq.mainEntity.length, 22);
        }
      }
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }

  // Verify outdated copy removed from all 4 Phase 3A files and 2.5% fee accuracy in mockCatalog
  for (const relPath of [
    'src/data/landingContent.ts',
    'src/data/mockCatalog.ts',
    'src/components/landing/SmartProfitShowcase.tsx',
    'src/components/landing/SupplierMarketplaceSection.tsx',
  ]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
    assert.equal(/Milestone 1\b/i.test(content), false, `Found stale Milestone 1 in ${relPath}`);
    assert.equal(
      /Placeholder Pricing|Pricing TBA|Estimated Platform Fee \(5%\)/i.test(content),
      false,
      `Found stale pricing/fee copy in ${relPath}`,
    );
  }
  const catalogSource = fs.readFileSync(path.resolve(process.cwd(), 'src/data/mockCatalog.ts'), 'utf-8');
  assert.match(catalogSource, /Platform Fee \(2\.5%\)/);
  assert.match(catalogSource, /-\$0\.60/);
  assert.match(catalogSource, /\+\$7\.40/);
});

test('Phase 3B/3C keeps legal drafts noindex, follow while /contact stays indexable with honest copy', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-phase3b-'));
  fs.writeFileSync(
    path.join(tempDist, 'index.html'),
    '<!doctype html><html><head><title>Placeholder</title></head><body>SPA_OK</body></html>',
  );

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      appUrl: 'https://hustlehub.example',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      const seenTitles = new Set<string>();
      const seenDescriptions = new Set<string>();
      const draftRoutes = [
        { route: '/terms', query: '?utm_source=legal' },
        { route: '/privacy', query: '?section=ndpa' },
        { route: '/refund-policy', query: '?ref=footer' },
        { route: '/acceptable-use', query: '?ref=signup' },
      ];

      for (const item of draftRoutes) {
        const res = await fetch(`${baseUrl}${item.route}${item.query}`);
        assert.equal(res.status, 200, `Expected 200 for ${item.route}`);
        assert.equal(res.headers.get('x-robots-tag'), 'noindex, follow');
        const html = await res.text();
        assert.match(html, /<meta name="robots" content="noindex, follow"\s*\/>/);
        assert.equal(/rel="canonical"/i.test(html), false, `Draft ${item.route} must not emit canonical`);
        assert.equal(html.includes('id="hh-jsonld"'), false, `Draft ${item.route} must not emit JSON-LD`);
        assert.equal(html.includes(item.query), false);

        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        const descMatch = html.match(/<meta name="description" content="([^"]+)"\s*\/>/);
        assert.ok(titleMatch && titleMatch[1].length > 10);
        assert.ok(descMatch && descMatch[1].length > 40);
        assert.equal(seenTitles.has(titleMatch[1]), false, `Duplicate title on ${item.route}`);
        assert.equal(seenDescriptions.has(descMatch[1]), false, `Duplicate description on ${item.route}`);
        seenTitles.add(titleMatch[1]);
        seenDescriptions.add(descMatch[1]);
      }

      const contactRes = await fetch(`${baseUrl}/contact?topic=support`);
      assert.equal(contactRes.status, 200);
      assert.equal(contactRes.headers.get('x-robots-tag'), null);
      const contactHtml = await contactRes.text();
      assert.match(contactHtml, /<meta name="robots" content="index, follow"\s*\/>/);
      assert.match(contactHtml, /<link rel="canonical" href="https:\/\/hustlehub\.example\/contact"\s*\/>/);
      assert.equal(contactHtml.includes('?topic=support'), false);

      const contactJsonLdMatch = contactHtml.match(
        /<script id="hh-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/,
      );
      assert.ok(contactJsonLdMatch, 'Missing JSON-LD on /contact');
      const parsed = JSON.parse(contactJsonLdMatch[1]) as { '@graph': Array<Record<string, unknown>> };
      const graphTypes = parsed['@graph'].map((node) => node['@type']);
      for (const expectedType of ['Organization', 'BreadcrumbList', 'ContactPage']) {
        assert.ok(graphTypes.includes(expectedType), `Expected ${expectedType} on /contact`);
      }
      const contactNode = parsed['@graph'].find((n) => n['@type'] === 'ContactPage') as {
        mainEntity: { email: string; telephone?: string; address?: unknown };
      };
      assert.equal(contactNode.mainEntity.email, OFFICIAL_CONTACT_EMAIL);
      assert.equal(contactNode.mainEntity.telephone, undefined);
      assert.equal(contactNode.mainEntity.address, undefined);
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }

  for (const relPath of [
    'src/pages/TermsPage.tsx',
    'src/pages/PrivacyPage.tsx',
    'src/pages/RefundPolicyPage.tsx',
    'src/pages/AcceptableUsePage.tsx',
    'src/pages/ContactPage.tsx',
    'src/data/legalPolicies.ts',
  ]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
    assert.equal(/Milestone 1\b/i.test(content), false, `Unexpected Milestone 1 in ${relPath}`);
    assert.equal(/\bRC[-\s]?\d{4,}\b|\bCAC\s*(No|Number|#)/i.test(content), false, `Fabricated RC/CAC in ${relPath}`);
    assert.equal(/WhatsApp|support@hustlehub\.app|\+234\s?\d{3}/i.test(content), false, `Unauthorized contact detail in ${relPath}`);
  }
  const contactSource = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ContactPage.tsx'), 'utf-8');
  assert.equal(/<form\b/i.test(contactSource), false, 'ContactPage must not contain a fake form');

  const rulesSource = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  assert.match(rulesSource, /match \/policyAcceptances\/\{acceptanceId\}/);
  assert.match(rulesSource, /cancelAtPeriodEnd/);
});

test('Phase 3B persists durable signup policy acceptance records and validates policy versions', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // Rejects acceptedTerms: false
    const rejectedTerms = await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-unverified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'New User', acceptedTerms: false }),
    });
    assert.equal(rejectedTerms.status, 400);

    // Rejects stale/mismatched policy versions
    const staleVersion = await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-unverified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'New User',
        acceptedTerms: true,
        termsVersion: 'old-version-0',
        privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
      }),
    });
    assert.equal(staleVersion.status, 400);
    const staleBody = (await staleVersion.json()) as { error?: { code?: string } };
    assert.equal(staleBody.error?.code, 'INVALID_TERMS_VERSION');

    // Accepts valid unverified signup and persists durable policyAcceptances record
    const okRes = await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-unverified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'New User',
        acceptedTerms: true,
        termsVersion: CURRENT_TERMS_VERSION,
        privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
        acceptanceSource: 'signup_email',
      }),
    });
    assert.equal(okRes.status, 201);
    const okBody = (await okRes.json()) as {
      created: boolean;
      policyAcceptance: {
        acceptanceId: string;
        uid: string;
        termsVersion: string;
        privacyPolicyVersion: string;
        explicitAcceptance: boolean;
        source: string;
        acceptedAt: string;
      };
    };
    assert.equal(okBody.created, true);
    assert.equal(okBody.policyAcceptance.uid, 'uid-unverified-1');
    assert.equal(okBody.policyAcceptance.termsVersion, CURRENT_TERMS_VERSION);
    assert.equal(okBody.policyAcceptance.privacyPolicyVersion, CURRENT_PRIVACY_VERSION);
    assert.equal(okBody.policyAcceptance.explicitAcceptance, true);
    assert.equal(okBody.policyAcceptance.source, 'signup_email');
    assert.ok(okBody.policyAcceptance.acceptedAt);

    // GET /auth/me surfaces the latest durable acceptance record
    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer valid-unverified' },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      policyAcceptance: { acceptanceId: string; termsVersion: string } | null;
    };
    assert.equal(meBody.policyAcceptance?.acceptanceId, okBody.policyAcceptance.acceptanceId);
    assert.equal(meBody.policyAcceptance?.termsVersion, CURRENT_TERMS_VERSION);

    // Re-calling register-profile preserves existing account idempotently without duplicating acceptance records
    const replayRes = await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-unverified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'New User',
        acceptedTerms: true,
        termsVersion: CURRENT_TERMS_VERSION,
        privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayBody = (await replayRes.json()) as {
      created: boolean;
      policyAcceptance: { acceptanceId: string };
    };
    assert.equal(replayBody.created, false);
    assert.equal(replayBody.policyAcceptance.acceptanceId, okBody.policyAcceptance.acceptanceId);
  });
});

test('Phase 3B supports idempotent period-end subscription cancellation while preserving access until expiresAt and billing records', async () => {
  const firestoreClient = createInMemoryFirestore();
  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // 1. Register verified reseller
    await fetch(`${baseUrl}/api/v1/auth/register-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fullName: 'Kemi Adeyemi',
        acceptedTerms: true,
        termsVersion: CURRENT_TERMS_VERSION,
        privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
        acceptanceSource: 'signup_google',
      }),
    });

    // 2. Cancelling with no subscription returns 404
    const missingCancel = await fetch(`${baseUrl}/api/v1/subscriptions/cancel`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(missingCancel.status, 404);

    // 3. Initiate and verify a paid sandbox Pro subscription
    const initRes = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planId: 'pro',
        billingPeriod: 'monthly',
        channel: 'bank_transfer',
        idempotencyKey: 'cancel-test-init-1',
      }),
    });
    assert.equal(initRes.status, 201);
    const initBody = (await initRes.json()) as { payment: { reference: string } };
    const paymentRef = initBody.payment.reference;

    const verifyRes = await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reference: paymentRef, simulatedOutcome: 'success' }),
    });
    assert.equal(verifyRes.status, 200);

    // 4. Cancel renewal — keeps status=active and paid entitlements until expiresAt, no refund issued
    const cancelRes = await fetch(`${baseUrl}/api/v1/subscriptions/cancel`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reason: 'Testing period-end cancellation' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelBody = (await cancelRes.json()) as {
      idempotent: boolean;
      alreadyCancelled: boolean;
      refundIssued: boolean;
      subscription: {
        status: SubscriptionStatus;
        cancelAtPeriodEnd: boolean;
        cancelledAt: string;
        expiresAt: string;
        lastPaymentRef: string;
      };
      entitlements: {
        effectiveStatus: string;
        cancelAtPeriodEnd: boolean;
        canAccessProCategories: boolean;
        canCreateNewSales: boolean;
      };
    };
    assert.equal(cancelBody.idempotent, false);
    assert.equal(cancelBody.alreadyCancelled, false);
    assert.equal(cancelBody.refundIssued, false);
    assert.equal(cancelBody.subscription.status, 'active');
    assert.equal(cancelBody.subscription.cancelAtPeriodEnd, true);
    assert.equal(cancelBody.subscription.lastPaymentRef, paymentRef);
    assert.equal(cancelBody.entitlements.effectiveStatus, 'active');
    assert.equal(cancelBody.entitlements.cancelAtPeriodEnd, true);
    assert.equal(cancelBody.entitlements.canAccessProCategories, true);
    assert.equal(cancelBody.entitlements.canCreateNewSales, true);

    const originalCancelledAt = cancelBody.subscription.cancelledAt;
    assert.ok(originalCancelledAt);

    // 5. Repeated cancellation is idempotent and does not overwrite original cancelledAt
    const replayCancel = await fetch(`${baseUrl}/api/v1/subscriptions/cancel`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-reseller-verified',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reason: 'Second attempt' }),
    });
    assert.equal(replayCancel.status, 200);
    const replayBody = (await replayCancel.json()) as {
      idempotent: boolean;
      alreadyCancelled: boolean;
      subscription: { cancelledAt: string; status: string };
    };
    assert.equal(replayBody.idempotent, true);
    assert.equal(replayBody.alreadyCancelled, true);
    assert.equal(replayBody.subscription.cancelledAt, originalCancelledAt);
    assert.equal(replayBody.subscription.status, 'active');

    // 6. Payment history & subscription record remain completely preserved
    const histRes = await fetch(`${baseUrl}/api/v1/payments/history`, {
      headers: { Authorization: 'Bearer valid-reseller-verified' },
    });
    assert.equal(histRes.status, 200);
    const histBody = (await histRes.json()) as { payments: Array<{ reference: string; status: string }> };
    assert.ok(histBody.payments.some((p) => p.reference === paymentRef && p.status === 'successful'));

    // 7. After expiresAt, entitlements deny new sales while keeping existing orders readable
    const afterExpiry = evaluateSubscriptionEntitlements(
      cancelBody.subscription,
      Date.parse(cancelBody.subscription.expiresAt) + 1000,
    );
    assert.equal(afterExpiry.effectiveStatus, 'cancelled');
    assert.equal(afterExpiry.canCreateNewSales, false);
    assert.equal(afterExpiry.canReadExistingOrders, true);

    // 8. Audit log was recorded
    const auditRows = await firestoreClient.runQuery(
      { collectionId: 'auditLogs', limit: 50 },
      'valid-admin',
    );
    assert.ok(
      auditRows.some(
        (r) => r.data.action === 'subscription_cancelled' && r.data.actorUid === 'uid-reseller-1',
      ),
    );
  });
});

test('Phase 3C serves indexable SEO/JSON-LD on /virtual-numbers and /airtime-data with honest supplier state and clean support email', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-phase3c-'));
  fs.writeFileSync(
    path.join(tempDist, 'index.html'),
    '<!doctype html><html><head><title>Placeholder</title></head><body>SPA_OK</body></html>',
  );

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      appUrl: 'https://hustlehub.example',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      const seenTitles = new Set<string>();
      const seenDescriptions = new Set<string>();
      const routes = [
        { route: '/virtual-numbers', query: '?country=NG&utm_source=test', faqCount: VIRTUAL_NUMBERS_FAQ_ITEMS.length },
        { route: '/airtime-data', query: '?network=mtn&ref=home', faqCount: AIRTIME_DATA_FAQ_ITEMS.length },
      ];

      for (const item of routes) {
        const res = await fetch(`${baseUrl}${item.route}${item.query}`);
        assert.equal(res.status, 200, `Expected 200 for ${item.route}`);
        assert.equal(res.headers.get('x-robots-tag'), null);
        const html = await res.text();
        assert.match(html, /<meta name="robots" content="index, follow"\s*\/>/);
        assert.match(
          html,
          new RegExp(`<link rel="canonical" href="https://hustlehub\\.example${item.route}"\\s*/>`),
        );
        assert.equal(html.includes(item.query), false);

        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        const descMatch = html.match(/<meta name="description" content="([^"]+)"\s*\/>/);
        assert.ok(titleMatch && titleMatch[1].length > 10);
        assert.ok(descMatch && descMatch[1].length > 40);
        assert.equal(seenTitles.has(titleMatch[1]), false);
        assert.equal(seenDescriptions.has(descMatch[1]), false);
        seenTitles.add(titleMatch[1]);
        seenDescriptions.add(descMatch[1]);

        const jsonLdMatch = html.match(
          /<script id="hh-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/,
        );
        assert.ok(jsonLdMatch, `Missing JSON-LD on ${item.route}`);
        const rawJsonLd = jsonLdMatch[1];
        assert.equal(/aggregateRating|"review"/i.test(rawJsonLd), false, `No fake ratings/reviews on ${item.route}`);
        const parsed = JSON.parse(rawJsonLd) as { '@graph': Array<Record<string, unknown>> };
        const graphTypes = parsed['@graph'].map((node) => node['@type']);
        for (const expectedType of ['Organization', 'BreadcrumbList', 'WebPage', 'Service', 'FAQPage']) {
          assert.ok(graphTypes.includes(expectedType), `Expected ${expectedType} on ${item.route}`);
        }
        const faqNode = parsed['@graph'].find((n) => n['@type'] === 'FAQPage') as {
          mainEntity: unknown[];
        };
        assert.equal(faqNode.mainEntity.length, item.faqCount);
      }
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }

  // Verify dynamic virtual-number directory counts match actual repo truth (138 total, 10 demo, 128 pending)
  const directory = buildVirtualNumberDirectoryList({ includeSupplierCostForReseller: false });
  assert.equal(directory.length, 138);
  assert.equal(directory.filter((c) => c.isDemoSeedCorridor).length, 10);
  assert.equal(
    directory.filter((c) => c.overallAvailability === 'supplier_integration_pending').length,
    128,
  );

  // Verify CustomerOrdersPage no longer contains the outdated support email fallback
  const customerOrdersSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/CustomerOrdersPage.tsx'),
    'utf-8',
  );
  assert.equal(customerOrdersSource.includes('support@hustlehub.app'), false);
  assert.match(customerOrdersSource, /OFFICIAL_CONTACT_EMAIL/);

  // Verify Phase 3C files contain accurate pricing/fee copy and no unsupported claims
  for (const relPath of [
    'src/data/servicePagesContent.ts',
    'src/pages/VirtualNumbersPage.tsx',
    'src/pages/AirtimeDataPage.tsx',
  ]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
    assert.equal(/Milestone 1\b/i.test(content), false, `Unexpected Milestone 1 in ${relPath}`);
    assert.equal(/support@hustlehub\.app/i.test(content), false, `Outdated email in ${relPath}`);
    assert.equal(/all 138 countries are (?:live|available)/i.test(content), false, `Misleading claim in ${relPath}`);
    assert.equal(/additional customer surcharge|charged on top.*customer/i.test(content), false, `Misleading fee wording in ${relPath}`);
    assert.equal(/aggregateRating/i.test(content), false, `No fake ratings in ${relPath}`);
  }
});

test('Phase 3D serves indexable SEO/JSON-LD on /gift-cards, /gaming, and /usa-esim, keeps /social-media-services deferred, and enforces demo disclosures', async () => {
  const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-phase3d-'));
  fs.writeFileSync(
    path.join(tempDist, 'index.html'),
    '<!doctype html><html><head><title>Placeholder</title></head><body>SPA_OK</body></html>',
  );

  try {
    const app = createServerApp({
      nodeEnv: 'production',
      appUrl: 'https://hustlehub.example',
      distDir: tempDist,
    });

    await withTestServer(app, async (baseUrl) => {
      const seenTitles = new Set<string>();
      const seenDescriptions = new Set<string>();
      const routes = [
        { route: '/gift-cards', query: '?brand=cloudplay&utm_source=test', faqCount: GIFT_CARDS_FAQ_ITEMS.length },
        { route: '/gaming', query: '?game=codm&ref=pricing', faqCount: GAMING_FAQ_ITEMS.length },
        { route: '/usa-esim', query: '?plan=10gb&ref=home', faqCount: USA_ESIM_FAQ_ITEMS.length },
      ];

      for (const item of routes) {
        const res = await fetch(`${baseUrl}${item.route}${item.query}`);
        assert.equal(res.status, 200, `Expected 200 for ${item.route}`);
        assert.equal(res.headers.get('x-robots-tag'), null);
        const html = await res.text();
        assert.match(html, /<meta name="robots" content="index, follow"\s*\/>/);
        assert.match(
          html,
          new RegExp(`<link rel="canonical" href="https://hustlehub\\.example${item.route}"\\s*/>`),
        );
        assert.equal(html.includes(item.query), false);

        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        const descMatch = html.match(/<meta name="description" content="([^"]+)"\s*\/>/);
        assert.ok(titleMatch && titleMatch[1].length > 10);
        assert.ok(descMatch && descMatch[1].length > 40);
        assert.equal(seenTitles.has(titleMatch[1]), false);
        assert.equal(seenDescriptions.has(descMatch[1]), false);
        seenTitles.add(titleMatch[1]);
        seenDescriptions.add(descMatch[1]);

        const jsonLdMatch = html.match(
          /<script id="hh-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/,
        );
        assert.ok(jsonLdMatch, `Missing JSON-LD on ${item.route}`);
        const rawJsonLd = jsonLdMatch[1];
        assert.equal(
          /aggregateRating|"review"|"offers"|"availability"/i.test(rawJsonLd),
          false,
          `No fabricated ratings/reviews/offers/stock on ${item.route}`,
        );
        const parsed = JSON.parse(rawJsonLd) as { '@graph': Array<Record<string, unknown>> };
        const graphTypes = parsed['@graph'].map((node) => node['@type']);
        for (const expectedType of ['Organization', 'BreadcrumbList', 'WebPage', 'Service', 'FAQPage']) {
          assert.ok(graphTypes.includes(expectedType), `Expected ${expectedType} on ${item.route}`);
        }
        const faqNode = parsed['@graph'].find((n) => n['@type'] === 'FAQPage') as {
          mainEntity: unknown[];
        };
        assert.equal(faqNode.mainEntity.length, item.faqCount);
      }

      // Deferred Social Media Services route must remain 404 / noindex, nofollow
      const smRes = await fetch(`${baseUrl}/social-media-services`);
      assert.equal(smRes.status, 404);
      assert.equal(smRes.headers.get('x-robots-tag'), 'noindex, nofollow');
      const smHtml = await smRes.text();
      assert.match(smHtml, /<meta name="robots" content="noindex, nofollow"\s*\/>/);
    });
  } finally {
    fs.rmSync(tempDist, { recursive: true, force: true });
  }

  // Verify demo selectors match canonical repository state & Pro-only entitlements
  const giftCards = getGiftCardDemoProducts();
  const gaming = getGamingDemoProducts();
  const esim = getUsaEsimDemoProducts();
  assert.equal(giftCards.length, 1);
  assert.equal(giftCards[0].productId, 'prod-05');
  assert.equal(gaming.length, 2);
  assert.ok(gaming.some((p) => p.productId === 'prod-09' && /CODM/i.test(p.name)));
  assert.equal(esim.length, 1);
  assert.equal(esim[0].productId, 'prod-06');
  for (const prod of [...giftCards, ...gaming, ...esim]) {
    assert.equal(prod.isDemoData, true);
    assert.equal(prod.subscriptionEligibility, 'pro_only');
  }

  // Verify Phase 3D files uphold honest disclosures & commercial accuracy
  for (const relPath of [
    'src/data/proProductPagesContent.ts',
    'src/pages/GiftCardsPage.tsx',
    'src/pages/GamingPage.tsx',
    'src/pages/UsaEsimPage.tsx',
  ]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
    assert.equal(/Milestone 1\b/i.test(content), false, `Unexpected Milestone 1 in ${relPath}`);
    assert.equal(/support@hustlehub\.app/i.test(content), false, `Outdated email in ${relPath}`);
    assert.equal(/aggregateRating/i.test(content), false, `No fake ratings in ${relPath}`);
    assert.equal(/fake followers|fake likes|fake views|guaranteed organic/i.test(content), false, `Prohibited claim in ${relPath}`);
    assert.equal(
      /(?<!\bnot (?:an |a )?)(?<!\bno extra )(?<!\bnever (?:an |a )?)\badditional customer surcharge\b/i.test(content),
      false,
      `Misleading fee copy in ${relPath}`,
    );
    assert.match(content, /demo/i, `Expected explicit demo disclosure in ${relPath}`);
  }
});

test('Deferred Social Media Services (including prod-03) are excluded from customer-facing catalog APIs and filters while eligible products and compliance rules remain intact', async () => {
  const firestoreClient = createInMemoryFirestore();
  // Seed an active Firestore listing in the deferred category to prove dynamic records are also hidden
  await firestoreClient.commitWrites([
    {
      type: 'upsert',
      docPath: 'products/dyn-deferred-social-01',
      data: {
        name: 'Active Dynamic Social Campaign',
        description: 'Authorised ad campaign seeded directly in Firestore.',
        category: 'Social media services',
        supplierId: 'sup-active-social',
        supplierDisplayName: 'Partner Social Co',
        supplierCostKobo: 500000,
        suggestedSellingPriceKobo: 750000,
        status: 'active',
        isDemoData: false,
      },
    },
  ]);

  const app = createServerApp({
    nodeEnv: 'development',
    verifyToken: mockVerifyToken,
    firestoreClient,
  });

  await withTestServer(app, async (baseUrl) => {
    // Give uid-reseller-2 an active Pro subscription to prove Pro callers also do not see deferred items
    const initPro = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'pro', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refPro = ((await initPro.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refPro, simulatedOutcome: 'success' }),
    });

    // 1. Both Starter and Pro callers do not receive prod-03 or deferred Firestore listings; other 8 products remain
    for (const token of ['valid-reseller-verified', 'valid-other-verified']) {
      const res = await fetch(`${baseUrl}/api/v1/catalog/products`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as {
        effectivePlan: string;
        products: Array<{ productId: string; category: string; eligibleForCaller: boolean }>;
      };
      const ids = json.products.map((p) => p.productId);
      assert.equal(ids.includes('prod-03'), false, `prod-03 leaked for ${json.effectivePlan}`);
      assert.equal(
        ids.includes('dyn-deferred-social-01'),
        false,
        `Deferred Firestore listing leaked for ${json.effectivePlan}`,
      );
      assert.equal(
        json.products.some((p) => p.category === 'Social media services'),
        false,
      );
      for (const expectedId of ['prod-01', 'prod-02', 'prod-04', 'prod-05', 'prod-06', 'prod-07', 'prod-08', 'prod-09']) {
        assert.equal(ids.includes(expectedId), true, `Missing eligible product ${expectedId}`);
      }
      if (json.effectivePlan === 'starter') {
        assert.equal(json.products.filter((p) => p.eligibleForCaller).length, 2);
      } else {
        assert.equal(json.products.filter((p) => p.eligibleForCaller).length, 8);
      }
    }

    // 2. Customer-facing assistant endpoint also excludes prod-03 and deferred Firestore items
    const assistantRes = await fetch(`${baseUrl}/api/v1/catalog/assistant?planId=pro`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(assistantRes.status, 200);
    const assistantJson = (await assistantRes.json()) as {
      recommendations: Array<{ product: { productId: string; category: string } }>;
    };
    assert.equal(
      assistantJson.recommendations.some(
        (r) => r.product.productId === 'prod-03' || r.product.category === 'Social media services',
      ),
      false,
    );
    assert.equal(assistantJson.recommendations.length, 8);

    // 3. Deferred category cannot be accessed through category, tier, or search query filters
    for (const query of [
      `category=${encodeURIComponent('Social media services')}`,
      `category=${encodeURIComponent('  social media services  ')}`,
      `search=${encodeURIComponent('Social')}`,
    ]) {
      const filterRes = await fetch(`${baseUrl}/api/v1/catalog/products?${query}`, {
        headers: { Authorization: 'Bearer valid-other-verified' },
      });
      assert.equal(filterRes.status, 200);
      const filterJson = (await filterRes.json()) as { products: Array<{ productId: string }> };
      assert.deepEqual(filterJson.products, [], `Expected empty result for query: ${query}`);
    }

    const proTierRes = await fetch(`${baseUrl}/api/v1/catalog/products?tier=pro_only`, {
      headers: { Authorization: 'Bearer valid-other-verified' },
    });
    assert.equal(proTierRes.status, 200);
    const proTierJson = (await proTierRes.json()) as {
      products: Array<{ productId: string; category: string }>;
    };
    assert.equal(proTierJson.products.length, 6);
    assert.equal(proTierJson.products.some((p) => p.productId === 'prod-03'), false);

    // 4. Backend prohibited-product compliance validation remains enforced for suppliers
    const regSup = await fetch(`${baseUrl}/api/v1/suppliers/register`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: 'Compliance Check Supplier',
        contactEmail: 'compliance@example.com',
        contactPhone: '+2348000000123',
        categoriesSupported: ['Social media services'],
        complianceAttestationAccepted: true,
      }),
    });
    assert.equal(regSup.status, 201);
    const supId = ((await regSup.json()) as { supplier: { supplierId: string } }).supplier.supplierId;
    await fetch(`${baseUrl}/api/v1/admin/suppliers/${supId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved' }),
    });

    const badRes = await fetch(`${baseUrl}/api/v1/suppliers/products`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Fake followers & likes boost',
        description: 'Automated bots with guaranteed organic growth.',
        category: 'Social media services',
        supplierCostKobo: 200000,
        suggestedSellingPriceKobo: 350000,
      }),
    });
    assert.equal(badRes.status, 400);
    assert.equal(((await badRes.json()) as { error: { code: string } }).error.code, 'POLICY_VIOLATION');

    // 5. Direct product-ID eligible-check and checkout reject prod-03 and deferred Firestore listing for BOTH Starter and Pro,
    //    even if a caller attempts to spoof category in the request body.
    const initStarter = await fetch(`${baseUrl}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter', billingPeriod: 'monthly', channel: 'card' }),
    });
    const refStarter = ((await initStarter.json()) as { payment: { reference: string } }).payment.reference;
    await fetch(`${baseUrl}/api/v1/payments/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: refStarter, simulatedOutcome: 'success' }),
    });

    for (const [token, storeId] of [
      ['valid-reseller-verified', 'uid-reseller-1'],
      ['valid-other-verified', 'uid-reseller-2'],
    ] as const) {
      for (const deferredId of ['prod-03', 'dyn-deferred-social-01']) {
        const eligRes = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: deferredId, category: 'Virtual numbers' }),
        });
        assert.equal(eligRes.status, 403);
        const eligJson = (await eligRes.json()) as { error: { code: string; message: string } };
        assert.equal(eligJson.error.code, 'CATEGORY_DEFERRED');
        assert.equal(/social|prod-03|dyn-deferred|partner/i.test(eligJson.error.message), false);

        const checkoutRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId,
            productId: deferredId,
            quantity: 1,
            category: 'Virtual numbers',
          }),
        });
        assert.equal(checkoutRes.status, 403);
        const checkoutJson = (await checkoutRes.json()) as { error: { code: string; message: string } };
        assert.equal(checkoutJson.error.code, 'CATEGORY_DEFERRED');
        assert.equal(/social|prod-03|dyn-deferred|partner/i.test(checkoutJson.error.message), false);
      }
    }

    // 5b. Invalid IDs, missing products, path-segment IDs, and whitespace-variant deferred Firestore category values are handled safely
    await firestoreClient.commitWrites([
      {
        type: 'upsert',
        docPath: 'products/dyn-deferred-weird-ws',
        data: {
          name: 'Whitespace Deferred Listing',
          description: 'Malformed category spacing.',
          category: '  SOCIAL   media\tSERVICES  ',
          supplierId: 'sup-active-social',
          supplierDisplayName: 'Partner Social Co',
          supplierCostKobo: 500000,
          suggestedSellingPriceKobo: 750000,
          status: 'active',
          isDemoData: false,
        },
      },
    ]);

    const weirdWsCheckout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-2', productId: 'dyn-deferred-weird-ws', quantity: 1 }),
    });
    assert.equal(weirdWsCheckout.status, 403);
    assert.equal(((await weirdWsCheckout.json()) as { error: { code: string } }).error.code, 'CATEGORY_DEFERRED');

    const emptyIdRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-2', productId: '   ', quantity: 1 }),
    });
    assert.equal(emptyIdRes.status, 400);

    for (const missingId of ['does-not-exist-999', 'foo/bar', '../users/uid-reseller-1']) {
      const missingRes = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: 'uid-reseller-2', productId: missingId, quantity: 1 }),
      });
      assert.equal(missingRes.status, 404, `Expected 404 for ${missingId}`);
      assert.equal(((await missingRes.json()) as { error: { code: string } }).error.code, 'PRODUCT_NOT_FOUND');
    }

    // Confirm ZERO orders, ZERO ledger entries, ZERO order audit logs, and NO extra payments were created by any rejected attempt
    const ordersAfterReject = await firestoreClient.runQuery({ collectionId: 'orders', limit: 50 }, 'valid-admin');
    const ledgerAfterReject = await firestoreClient.runQuery({ collectionId: 'ledgerTransactions', limit: 50 }, 'valid-admin');
    const paymentsAfterReject = await firestoreClient.runQuery({ collectionId: 'subscriptionPayments', limit: 50 }, 'valid-admin');
    const auditAfterReject = await firestoreClient.runQuery({ collectionId: 'auditLogs', limit: 100 }, 'valid-admin');
    assert.equal(ordersAfterReject.length, 0);
    assert.equal(ledgerAfterReject.length, 0);
    // Only the 2 subscription initiation payments (Pro + Starter) should exist
    assert.equal(paymentsAfterReject.length, 2);
    assert.equal(
      auditAfterReject.some((row) => row.data.action === 'order_created_pending_payment'),
      false,
    );

    // 6. Eligible products continue to succeed for Starter (prod-01) and Pro (prod-04)
    const starterEligOk = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'prod-01' }),
    });
    assert.equal(starterEligOk.status, 200);

    const proCheckoutOk = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-2', productId: 'prod-04', quantity: 1 }),
    });
    assert.equal(proCheckoutOk.status, 201);
    const ordersAfterEligible = await firestoreClient.runQuery({ collectionId: 'orders', limit: 50 }, 'valid-admin');
    assert.equal(ordersAfterEligible.length, 1);
  });
});






