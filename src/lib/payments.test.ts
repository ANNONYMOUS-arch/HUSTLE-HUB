import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_SUBSCRIPTION_AMOUNTS_KOBO,
  buildIntroPromoSummary,
  canTransitionPaymentStatus,
  computeSubscriptionExpiryIso,
  evaluateSubscriptionEntitlements,
  formatKoboAsNaira,
  generateSubscriptionReference,
  getPlanPricingKobo,
  INTRO_MONTHLY_PROMO_CODE,
  nairaToKobo,
  normalizeEmailForPromo,
  PAYMENT_PROVIDER_COMPARISON,
} from './payments.ts';

test('M3 pricing in integer kobo matches confirmed Naira pricing across all billing cycles', () => {
  assert.equal(nairaToKobo(5000), 500000);
  assert.equal(getPlanPricingKobo('starter', 'monthly').amountKobo, 500000);
  assert.equal(getPlanPricingKobo('starter', 'quarterly').amountKobo, 1350000);
  assert.equal(getPlanPricingKobo('starter', 'yearly').amountKobo, 5000000);

  assert.equal(getPlanPricingKobo('pro', 'monthly').amountKobo, 1800000);
  assert.equal(getPlanPricingKobo('pro', 'quarterly').amountKobo, 4860000);
  assert.equal(getPlanPricingKobo('pro', 'yearly').amountKobo, 18000000);

  assert.equal(ALLOWED_SUBSCRIPTION_AMOUNTS_KOBO.size, 8);
  assert.ok(ALLOWED_SUBSCRIPTION_AMOUNTS_KOBO.has(425000));
  assert.ok(ALLOWED_SUBSCRIPTION_AMOUNTS_KOBO.has(1530000));
  assert.equal(formatKoboAsNaira(500000), '₦5,000');
  assert.equal(formatKoboAsNaira(425000), '₦4,250');
  assert.equal(formatKoboAsNaira(1530000), '₦15,300');
  assert.equal(formatKoboAsNaira(4860000), '₦48,600');
  assert.equal(formatKoboAsNaira(12345), '₦123.45');
});

test('Introductory 15% first-month promo computes exact integer kobo and never stacks on quarterly/yearly', () => {
  const starterIntro = getPlanPricingKobo('starter', 'monthly', { introPromoEligible: true });
  assert.equal(starterIntro.originalAmountKobo, 500000);
  assert.equal(starterIntro.discountAmountKobo, 75000);
  assert.equal(starterIntro.amountKobo, 425000);
  assert.equal(starterIntro.renewalAmountKobo, 500000);
  assert.equal(starterIntro.introPromoApplied, true);
  assert.equal(starterIntro.introPromoCode, INTRO_MONTHLY_PROMO_CODE);

  const proIntro = getPlanPricingKobo('pro', 'monthly', { introPromoEligible: true });
  assert.equal(proIntro.originalAmountKobo, 1800000);
  assert.equal(proIntro.discountAmountKobo, 270000);
  assert.equal(proIntro.amountKobo, 1530000);
  assert.equal(proIntro.renewalAmountKobo, 1800000);
  assert.equal(proIntro.introPromoApplied, true);
  assert.equal(proIntro.introPromoCode, INTRO_MONTHLY_PROMO_CODE);

  // Returning/ineligible subscribers pay normal monthly rates
  const starterRenewal = getPlanPricingKobo('starter', 'monthly', { introPromoEligible: false });
  assert.equal(starterRenewal.amountKobo, 500000);
  assert.equal(starterRenewal.discountAmountKobo, 0);
  assert.equal(starterRenewal.introPromoApplied, false);

  // Quarterly (10%) and Yearly (2 months free) NEVER stack the 15% first-month promo
  const starterQ = getPlanPricingKobo('starter', 'quarterly', { introPromoEligible: true });
  assert.equal(starterQ.amountKobo, 1350000);
  assert.equal(starterQ.introPromoApplied, false);
  assert.equal(starterQ.renewalAmountKobo, 1350000);

  const proY = getPlanPricingKobo('pro', 'yearly', { introPromoEligible: true });
  assert.equal(proY.amountKobo, 18000000);
  assert.equal(proY.introPromoApplied, false);
  assert.equal(proY.renewalAmountKobo, 18000000);

  const summary = buildIntroPromoSummary({
    eligible: true,
    alreadyRedeemed: false,
    reason: 'Eligible test',
  });
  assert.equal(summary.starter.amountKobo, 425000);
  assert.equal(summary.pro.amountKobo, 1530000);

  // Email canonicalization blocks trivial case/whitespace/Gmail alias duplication
  assert.equal(normalizeEmailForPromo('  Jane.Doe+promo@googlemail.com '), 'janedoe@gmail.com');
  assert.equal(normalizeEmailForPromo('janedoe@gmail.com'), 'janedoe@gmail.com');
  assert.equal(normalizeEmailForPromo('Founder@Shop.ng'), 'founder@shop.ng');
});

test('M3 payment status state machine enforces valid and terminal transitions', () => {
  assert.equal(canTransitionPaymentStatus('pending', 'successful'), true);
  assert.equal(canTransitionPaymentStatus('pending', 'failed'), true);
  assert.equal(canTransitionPaymentStatus('pending', 'expired'), true);
  assert.equal(canTransitionPaymentStatus('successful', 'refunded'), true);

  assert.equal(canTransitionPaymentStatus('failed', 'successful'), false);
  assert.equal(canTransitionPaymentStatus('expired', 'successful'), false);
  assert.equal(canTransitionPaymentStatus('refunded', 'successful'), false);
  assert.equal(canTransitionPaymentStatus('successful', 'pending'), false);
});

test('M3 subscription reference generator and provider recommendation structure are deterministic', () => {
  const ref = generateSubscriptionReference('uid_kemi_123', Date.UTC(2026, 4, 10));
  assert.match(ref, /^HH-SUB-20260510-UIDK-[A-Z0-9]{6}$/);
  assert.equal(PAYMENT_PROVIDER_COMPARISON.recommendedProvider, 'paystack');
  assert.ok(PAYMENT_PROVIDER_COMPARISON.comparisonRows.length >= 5);
});

test('M3 entitlement evaluator enforces Starter vs Pro boundaries and expiry rules', () => {
  const startIso = '2026-01-01T00:00:00.000Z';
  const expiryIso = computeSubscriptionExpiryIso('monthly', startIso);
  assert.equal(expiryIso, '2026-01-31T00:00:00.000Z');

  const starterActive = evaluateSubscriptionEntitlements(
    {
      planId: 'starter',
      status: 'active',
      expiresAt: expiryIso,
    },
    Date.parse('2026-01-15T00:00:00.000Z'),
  );
  assert.equal(starterActive.effectiveStatus, 'active');
  assert.equal(starterActive.canAccessStarterCategories, true);
  assert.equal(starterActive.canAccessProCategories, false);
  assert.equal(starterActive.canAccessSmartProfitEngine, false);
  assert.equal(starterActive.canExportFullReports, false);
  assert.equal(starterActive.canCreateNewSales, true);
  assert.equal(starterActive.isSandboxOnly, true);

  const proActive = evaluateSubscriptionEntitlements(
    {
      planId: 'pro',
      status: 'active',
      expiresAt: expiryIso,
    },
    Date.parse('2026-01-15T00:00:00.000Z'),
  );
  assert.equal(proActive.canAccessProCategories, true);
  assert.equal(proActive.canAccessSmartProfitEngine, true);
  assert.equal(proActive.canExportFullReports, true);
  assert.equal(proActive.canCreateNewSales, true);

  const expiredSub = evaluateSubscriptionEntitlements(
    {
      planId: 'pro',
      status: 'active',
      expiresAt: expiryIso,
    },
    Date.parse('2026-02-02T00:00:00.000Z'),
  );
  assert.equal(expiredSub.effectiveStatus, 'expired');
  assert.equal(expiredSub.cancelAtPeriodEnd, false);
  assert.equal(expiredSub.canCreateNewSales, false);
  assert.equal(expiredSub.canReadExistingOrders, true);

  // Cancel-at-period-end keeps paid access active until expiresAt
  const cancelledFuture = evaluateSubscriptionEntitlements(
    {
      planId: 'pro',
      status: 'active',
      expiresAt: expiryIso,
      cancelAtPeriodEnd: true,
      cancelledAt: '2026-01-10T00:00:00.000Z',
    },
    Date.parse('2026-01-20T00:00:00.000Z'),
  );
  assert.equal(cancelledFuture.effectiveStatus, 'active');
  assert.equal(cancelledFuture.cancelAtPeriodEnd, true);
  assert.equal(cancelledFuture.canAccessProCategories, true);
  assert.equal(cancelledFuture.canCreateNewSales, true);
  assert.match(cancelledFuture.reason, /renewal cancelled/i);

  // After expiresAt, cancel-at-period-end transitions to cancelled while keeping order history readable
  const cancelledEnded = evaluateSubscriptionEntitlements(
    {
      planId: 'pro',
      status: 'active',
      expiresAt: expiryIso,
      cancelAtPeriodEnd: true,
      cancelledAt: '2026-01-10T00:00:00.000Z',
    },
    Date.parse('2026-02-02T00:00:00.000Z'),
  );
  assert.equal(cancelledEnded.effectiveStatus, 'cancelled');
  assert.equal(cancelledEnded.cancelAtPeriodEnd, true);
  assert.equal(cancelledEnded.canAccessProCategories, false);
  assert.equal(cancelledEnded.canCreateNewSales, false);
  assert.equal(cancelledEnded.canReadExistingOrders, true);
});
