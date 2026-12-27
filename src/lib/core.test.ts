import test from 'node:test';
import assert from 'node:assert/strict';
import { matchAppRoute, normalizePathname, isRouteActive } from './router';
import { sanitizeStoreSlug, validateLoginForm, validateSignupForm } from './validation';
import {
  calculateDemonstrationProfit,
  calculateMarketplaceGrossMargin,
} from './profitEngine';
import {
  ALL_DIGITAL_CATEGORIES,
  DEMO_CATALOG_PRODUCTS,
  PLAN_COMPARISON_MATRIX,
  PRO_ONLY_CATEGORIES,
  SMART_PROFIT_CAPABILITIES,
  STARTER_PRO_CATEGORIES,
} from '../data/mockCatalog';
import {
  CUSTOMER_NEED_CARDS,
  HERO_DEMO_PRODUCTS,
  LANDING_FAQ_ITEMS,
  LANDING_PLANS,
  RESELLER_BENEFITS,
  RESELLER_MARKETPLACE_CAPABILITIES,
  SAMPLE_SUPPLIER_SUBMISSIONS,
  SUPPLIER_BENEFITS,
  SUPPLIER_CAPABILITIES,
  SUPPLIER_MARKETPLACE_CATEGORIES,
} from '../data/landingContent';
import {
  BILLING_PERIOD_OPTIONS,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  PLAN_DEFINITIONS,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
} from '../data/pricing';

test('normalizePathname strips trailing slashes and query params', () => {
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/dashboard/'), '/dashboard');
  assert.equal(normalizePathname('/marketplace?category=saas'), '/marketplace');
  assert.equal(normalizePathname(''), '/');
});

test('matchAppRoute resolves all initial M1 routes and returns null for unknown routes', () => {
  assert.equal(matchAppRoute('/')?.environment, 'marketing');
  assert.equal(matchAppRoute('/login')?.environment, 'auth');
  assert.equal(matchAppRoute('/signup')?.environment, 'auth');
  assert.equal(matchAppRoute('/dashboard')?.environment, 'reseller');
  assert.equal(matchAppRoute('/store-builder')?.environment, 'reseller');
  assert.equal(matchAppRoute('/marketplace')?.environment, 'reseller');
  assert.equal(matchAppRoute('/admin')?.environment, 'admin');
  assert.equal(matchAppRoute('/does-not-exist'), null);
});

test('isRouteActive compares normalized paths accurately', () => {
  assert.equal(isRouteActive('/dashboard/', '/dashboard'), true);
  assert.equal(isRouteActive('/login', '/signup'), false);
});

test('sanitizeStoreSlug produces clean URL-safe storefront slugs', () => {
  assert.equal(sanitizeStoreSlug('Northstar Digital Studio!'), 'northstar-digital-studio');
  assert.equal(sanitizeStoreSlug('   Cloud---Kit 2026  '), 'cloud-kit-2026');
});

test('validateLoginForm catches invalid emails and short passwords', () => {
  const emptyResult = validateLoginForm({ email: '', password: '' });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.email);
  assert.ok(emptyResult.errors.password);

  const validResult = validateLoginForm({ email: 'founder@northstar.io', password: 'strongpassword' });
  assert.equal(validResult.valid, true);
});

test('validateSignupForm enforces required fields, matching confirmPassword, and terms agreement', () => {
  const badResult = validateSignupForm({
    fullName: 'A',
    email: 'not-an-email',
    password: '123',
    confirmPassword: '456',
    acceptedTerms: false,
  });
  assert.equal(badResult.valid, false);
  assert.ok(badResult.errors.fullName);
  assert.ok(badResult.errors.email);
  assert.ok(badResult.errors.password);
  assert.ok(badResult.errors.confirmPassword);
  assert.ok(badResult.errors.acceptedTerms);

  const mismatchResult = validateSignupForm({
    fullName: 'Elena Vance',
    email: 'elena@northstardigital.co',
    password: 'secure-password-99',
    confirmPassword: 'different-password',
    acceptedTerms: true,
  });
  assert.equal(mismatchResult.valid, false);
  assert.equal(mismatchResult.errors.confirmPassword, 'Passwords do not match.');

  const goodResult = validateSignupForm({
    fullName: 'Elena Vance',
    email: 'elena@northstardigital.co',
    password: 'secure-password-99',
    confirmPassword: 'secure-password-99',
    acceptedTerms: true,
  });
  assert.equal(goodResult.valid, true);
});

test('calculateDemonstrationProfit computes accurate demonstration margins', () => {
  const result = calculateDemonstrationProfit({
    wholesaleCost: 15,
    retailPrice: 40,
    estimatedMonthlyUnits: 10,
    platformFeePercent: 5,
  });

  assert.equal(result.grossRevenue, 400);
  assert.equal(result.wholesaleTotal, 150);
  assert.equal(result.platformFeeAmount, 20);
  assert.equal(result.estimatedNetProfit, 230);
  assert.equal(result.unitMarginAmount, 23);
  assert.equal(result.marginPercent, 57.5);
  assert.equal(result.isViable, true);
});

test('confirmed product catalogue strictly separates Starter & Pro from Pro Only categories', () => {
  assert.deepEqual(
    STARTER_PRO_CATEGORIES.map((c) => c.name),
    ['Virtual numbers', 'Mobile airtime and data'],
  );
  assert.deepEqual(
    PRO_ONLY_CATEGORIES.map((c) => c.name),
    [
      'Social media services',
      'Gaming products',
      'Digital gift cards',
      'USA eSIM services',
      'Email addresses',
      'Proxy services',
    ],
  );
  assert.equal(ALL_DIGITAL_CATEGORIES.length, 8);
  assert.ok(STARTER_PRO_CATEGORIES.every((c) => c.accessTier === 'Starter & Pro'));
  assert.ok(PRO_ONLY_CATEGORIES.every((c) => c.accessTier === 'Pro Only'));

  const categoryTierByName = new Map(ALL_DIGITAL_CATEGORIES.map((c) => [c.name, c.accessTier]));
  for (const product of DEMO_CATALOG_PRODUCTS) {
    assert.equal(product.accessTier, categoryTierByName.get(product.category));
  }

  const proExclusiveRow = PLAN_COMPARISON_MATRIX.find((r) => r.feature.includes('Smart Profit Engine'));
  assert.equal(proExclusiveRow?.starter, 'Not included');
  assert.equal(proExclusiveRow?.pro, 'Pro Exclusive');
  assert.equal(SMART_PROFIT_CAPABILITIES.length, 6);
});

test('M1.2 landing content preserves product access boundaries, Naira hero demos, and 7 FAQs', () => {
  assert.equal(CUSTOMER_NEED_CARDS.length, 7);
  assert.equal(CUSTOMER_NEED_CARDS.filter((c) => c.badge === 'EVERY PLAN').length, 2);
  assert.equal(CUSTOMER_NEED_CARDS.filter((c) => c.badge === 'PRO').length, 5);
  assert.equal(LANDING_FAQ_ITEMS.length, 7);
  assert.ok(HERO_DEMO_PRODUCTS.every((p) => p.retailNaira > p.wholesaleNaira));
  assert.equal(LANDING_PLANS.starter.pricePlaceholder, '₦5,000/month');
  assert.equal(LANDING_PLANS.pro.pricePlaceholder, '₦18,000/month');
});

test('M1.3 official subscription pricing matches confirmed Starter and Pro totals across all billing periods', () => {
  assert.equal(STARTER_MONTHLY_PRICE_NAIRA, 5000);
  assert.equal(PRO_MONTHLY_PRICE_NAIRA, 18000);
  assert.equal(BILLING_PERIOD_OPTIONS.length, 3);

  const starterMonthly = calculatePlanPricing('starter', 'monthly');
  assert.equal(starterMonthly.totalPayableNaira, 5000);
  assert.equal(starterMonthly.formattedTotal, '₦5,000');
  assert.equal(starterMonthly.durationLabel, '1 Month');
  assert.equal(starterMonthly.savingsNaira, 0);

  const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
  assert.equal(starterQuarterly.totalPayableNaira, 13500);
  assert.equal(starterQuarterly.formattedTotal, '₦13,500');
  assert.equal(starterQuarterly.durationLabel, '3 Months');
  assert.equal(starterQuarterly.savingsNaira, 1500);

  const starterYearly = calculatePlanPricing('starter', 'yearly');
  assert.equal(starterYearly.totalPayableNaira, 50000);
  assert.equal(starterYearly.formattedTotal, '₦50,000');
  assert.equal(starterYearly.durationLabel, '12 Months');
  assert.equal(starterYearly.savingsNaira, 10000);

  const proMonthly = calculatePlanPricing('pro', 'monthly');
  assert.equal(proMonthly.totalPayableNaira, 18000);
  assert.equal(proMonthly.formattedTotal, '₦18,000');
  assert.equal(proMonthly.durationLabel, '1 Month');
  assert.equal(proMonthly.savingsNaira, 0);

  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  assert.equal(proQuarterly.totalPayableNaira, 48600);
  assert.equal(proQuarterly.formattedTotal, '₦48,600');
  assert.equal(proQuarterly.durationLabel, '3 Months');
  assert.equal(proQuarterly.savingsNaira, 5400);

  const proYearly = calculatePlanPricing('pro', 'yearly');
  assert.equal(proYearly.totalPayableNaira, 180000);
  assert.equal(proYearly.formattedTotal, '₦180,000');
  assert.equal(proYearly.durationLabel, '12 Months');
  assert.equal(proYearly.savingsNaira, 36000);

  assert.equal(PLAN_DEFINITIONS.pro.badgeText, 'MOST POPULAR');
  assert.equal(PLAN_DEFINITIONS.pro.featuresPrefix, 'Everything in Starter, plus:');
  assert.ok(PLAN_DEFINITIONS.starter.features.includes('Virtual numbers.'));
  assert.ok(PLAN_DEFINITIONS.starter.features.includes('Mobile airtime and data.'));
  assert.ok(PLAN_DEFINITIONS.pro.features.includes('Smart Profit Engine.'));

  const starterIntro = calculateIntroMonthlyPricing('starter');
  assert.equal(starterIntro.regularMonthlyNaira, 5000);
  assert.equal(starterIntro.discountNaira, 750);
  assert.equal(starterIntro.firstMonthTotalNaira, 4250);
  assert.equal(starterIntro.renewalMonthlyNaira, 5000);
  assert.equal(starterIntro.formattedFirstMonthTotal, '₦4,250');

  const proIntro = calculateIntroMonthlyPricing('pro');
  assert.equal(proIntro.regularMonthlyNaira, 18000);
  assert.equal(proIntro.discountNaira, 2700);
  assert.equal(proIntro.firstMonthTotalNaira, 15300);
  assert.equal(proIntro.renewalMonthlyNaira, 18000);
  assert.equal(proIntro.formattedFirstMonthTotal, '₦15,300');
});

test('Part K Customer Needs cards match required titles, statements, and plan access badges', () => {
  assert.deepEqual(
    CUSTOMER_NEED_CARDS.map((card) => ({
      title: card.title,
      request: card.request,
      badge: card.badge,
    })),
    [
      {
        title: 'Virtual Numbers',
        request: 'I need a number for a verification code.',
        badge: 'EVERY PLAN',
      },
      {
        title: 'Airtime & Data',
        request: 'I need to recharge my phone or buy data.',
        badge: 'EVERY PLAN',
      },
      {
        title: 'Gaming',
        request: 'I want gaming credits.',
        badge: 'PRO',
      },
      {
        title: 'Gift Cards',
        request: 'I want to buy a digital gift card.',
        badge: 'PRO',
      },
      {
        title: 'USA eSIM',
        request: 'I need mobile connectivity in the US.',
        badge: 'PRO',
      },
      {
        title: 'Email Addresses',
        request: 'I need an email address for registration.',
        badge: 'PRO',
      },
      {
        title: 'Proxies',
        request: 'I need an internet address from another country.',
        badge: 'PRO',
      },
    ],
  );

  // Deferred Social Media Services card and misleading follower/likes/views promo copy must be absent
  assert.equal(
    CUSTOMER_NEED_CARDS.some((card) => card.id === 'need-social-media'),
    false,
  );
  for (const card of CUSTOMER_NEED_CARDS) {
    assert.equal(
      /followers|likes and views|guaranteed.*growth/i.test(`${card.title} ${card.request} ${card.description}`),
      false,
    );
  }

  // Deferred Social media services must not appear as an active Pro entitlement
  assert.equal(
    PLAN_DEFINITIONS.pro.features.some((f) => /social media services/i.test(f)),
    false,
  );
  assert.equal(
    LANDING_PLANS.pro.includes.some((f) => /social media services/i.test(f)),
    false,
  );
  const deferredRow = PLAN_COMPARISON_MATRIX.find((r) => /social media services/i.test(r.feature));
  assert.ok(deferredRow);
  assert.equal(deferredRow.starter, 'Unavailable');
  assert.equal(deferredRow.pro, 'Deferred / Unavailable');
});

test('Part K Supplier Marketplace categories, capabilities, and gross margin calculation are accurate', () => {
  assert.deepEqual(
    SUPPLIER_MARKETPLACE_CATEGORIES.map((category) => category.name),
    [
      'Software subscriptions',
      'Gaming',
      'Gift Cards',
      'Airtime and Data',
      'Digital Services',
      'Connectivity',
    ],
  );
  assert.equal(SUPPLIER_CAPABILITIES.length, 9);
  assert.equal(RESELLER_MARKETPLACE_CAPABILITIES.length, 7);
  assert.equal(SUPPLIER_BENEFITS.length, 4);
  assert.equal(RESELLER_BENEFITS.length, 5);
  assert.ok(SAMPLE_SUPPLIER_SUBMISSIONS.every((item) => item.supplierPriceNaira > 0));

  const grossMarginDemo = calculateMarketplaceGrossMargin({
    customerPaymentNaira: 3000,
    supplierProductCostNaira: 2000,
  });
  assert.equal(grossMarginDemo.customerPaymentNaira, 3000);
  assert.equal(grossMarginDemo.supplierProductCostNaira, 2000);
  assert.equal(grossMarginDemo.resellerGrossMarginNaira, 1000);

  const sanitizedEdge = calculateMarketplaceGrossMargin({
    customerPaymentNaira: -500,
    supplierProductCostNaira: Number.NaN,
  });
  assert.equal(sanitizedEdge.customerPaymentNaira, 0);
  assert.equal(sanitizedEdge.supplierProductCostNaira, 0);
  assert.equal(sanitizedEdge.resellerGrossMarginNaira, 0);
});
