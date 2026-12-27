import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdminReadinessSummary } from './adminReadiness.ts';
import { DEFAULT_PLATFORM_FEE_BPS, isCategoryDeferred } from './catalog.ts';
import { getPlanPricingKobo, INTRO_MONTHLY_DISCOUNT_PERCENT } from './payments.ts';
import { matchAppRoute } from './router.ts';
import { findAdminNavItem } from '../components/admin/navigation/adminNavConfig.ts';
import { buildAdminSupportOverview } from './adminSupport.ts';

test('Phase 4.7 readiness summary distinguishes implementation from operational readiness and never claims production-ready', () => {
  const summary = buildAdminReadinessSummary();
  assert.equal(summary.productionReady, false);
  assert.equal(summary.implementedModuleCount, 10);
  assert.equal(summary.deferredModuleCount, 1);

  const byKey = new Map(summary.items.map((item) => [item.key, item]));
  assert.equal(byKey.get('admin_modules')?.implementationStatus, 'implemented');
  assert.equal(byKey.get('admin_modules')?.operationalReadiness, 'sandbox_only');
  assert.equal(byKey.get('email_support')?.implementationStatus, 'implemented');
  assert.equal(byKey.get('in_app_ticketing')?.implementationStatus, 'not_implemented');
  assert.equal(byKey.get('supplier_integrations')?.operationalReadiness, 'not_connected');
  assert.equal(byKey.get('live_payments')?.operationalReadiness, 'pending_verification');
  assert.equal(byKey.get('firestore_verification')?.operationalReadiness, 'pending_verification');

  // Ensure no credentials or internal config values leak in readiness copy
  const serialized = JSON.stringify(summary);
  assert.ok(!serialized.includes('AIza'));
  assert.ok(!serialized.includes('sk_live'));
  assert.ok(!serialized.includes('sk_test'));
});

test('Phase 4.7 launch checklist covers all 7 required launch areas without falsely marking items complete', () => {
  const summary = buildAdminReadinessSummary();
  const keys = summary.launchChecklist.map((c) => c.key);
  assert.deepEqual(keys, [
    'emulator_staging',
    'financial_integrity',
    'live_payments_settlement',
    'supplier_onboarding_inventory',
    'admin_provisioning',
    'legal_policy_review',
    'support_model_decision',
  ]);
  for (const item of summary.launchChecklist) {
    assert.ok(['outstanding', 'sandbox_only', 'pending_review'].includes(item.status));
    assert.ok(item.evidence.trim().length > 10);
    assert.ok(item.outstanding.trim().length > 10);
  }
});

test('Phase 4.7 admin routes, navigation labels, and commercial/deferred invariants are consistent', () => {
  const implementedRoutes = [
    '/admin',
    '/admin/users',
    '/admin/subscriptions',
    '/admin/suppliers',
    '/admin/products',
    '/admin/finance',
    '/admin/transactions',
    '/admin/wallets',
    '/admin/withdrawals',
    '/admin/support',
  ];

  for (const path of implementedRoutes) {
    const matched = matchAppRoute(path);
    assert.ok(matched, `Expected route definition for ${path}`);
    assert.equal(matched.environment, 'admin');
    assert.equal(matched.robots, 'noindex, nofollow');
  }

  const ordersNav = findAdminNavItem('orders');
  assert.equal(ordersNav.availability, 'planned');
  assert.equal(ordersNav.plannedPhase, 'Post-4.7 (Deferred)');

  // Support queue counts remain separate from unavailable ticket metrics
  const support = buildAdminSupportOverview({
    pendingRefundsCount: 4,
    pendingRefundsTruncated: false,
    pendingSuppliersCount: 2,
    pendingSuppliersTruncated: false,
    scanCapPerCollection: 500,
  });
  assert.equal(support.metrics.openTickets, null);
  assert.equal(support.relatedOperationalQueues[0].count, 4);

  // Commercial rules & deferred category invariants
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
  assert.equal(isCategoryDeferred('Social Media Services'), true);
});
