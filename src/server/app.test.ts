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
      const results: Array<{ id: string; data: Record<string, unknown> }> = [];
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
    assert.equal(init1Json.payment.amountKobo, 500000);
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
    assert.equal(catalogStarterJson.products.length, 9);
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
        eligibleForPlan: boolean;
        recommendedSellingPriceKobo: number;
        estimatedGrossMarginKobo: number;
      }>;
    };
    assert.equal(assistantProJson.planId, 'pro');
    assert.equal(assistantProJson.recommendations.filter((r) => r.eligibleForPlan).length, 9);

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

test('Social Media Services enforces Pro entitlement on backend, Starter can view only, and bots/fake engagement/guaranteed organic growth are blocked', async () => {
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

    await fetch(`${baseUrl}/api/v1/admin/products/${approvedProdId}/review`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'active', reviewNotes: 'Compliant service approved' }),
    });

    // 3. Starter user CAN view Social media services in catalog (distinguishing demo vs approved supplier), but CANNOT purchase
    const starterCatalogRes = await fetch(
      `${baseUrl}/api/v1/catalog/products?category=${encodeURIComponent('Social media services')}`,
      { headers: { Authorization: 'Bearer valid-reseller-verified' } },
    );
    assert.equal(starterCatalogRes.status, 200);
    const starterCatJson = (await starterCatalogRes.json()) as {
      products: Array<{ productId: string; eligibleForCaller: boolean; isDemoData: boolean; subscriptionEligibility: string }>;
    };
    const demoSocial = starterCatJson.products.find((p) => p.productId === 'prod-03');
    const liveSocial = starterCatJson.products.find((p) => p.productId === approvedProdId);
    assert.ok(demoSocial);
    assert.equal(demoSocial.isDemoData, true);
    assert.equal(demoSocial.eligibleForCaller, false);
    assert.ok(liveSocial);
    assert.equal(liveSocial.isDemoData, false);
    assert.equal(liveSocial.eligibleForCaller, false);
    assert.equal(liveSocial.subscriptionEligibility, 'pro_only');

    const starterEligibleBlock = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: approvedProdId }),
    });
    assert.equal(starterEligibleBlock.status, 403);
    assert.equal(((await starterEligibleBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    const starterCheckoutBlock = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-reseller-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-1', productId: approvedProdId, quantity: 1 }),
    });
    assert.equal(starterCheckoutBlock.status, 403);
    assert.equal(((await starterCheckoutBlock.json()) as { error: { code: string } }).error.code, 'PRO_PLAN_REQUIRED');

    // 4. Pro user CAN check eligibility and checkout approved Social Media Services
    const proEligibleOk = await fetch(`${baseUrl}/api/v1/sales/eligible-check`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: approvedProdId }),
    });
    assert.equal(proEligibleOk.status, 200);

    const proCheckoutOk = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-other-verified', 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'uid-reseller-2', productId: approvedProdId, quantity: 1 }),
    });
    assert.equal(proCheckoutOk.status, 201);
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



