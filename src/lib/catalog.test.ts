import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductAssistantRecommendations,
  calculateKoboUnitEconomics,
  CANONICAL_DEMO_PRODUCTS,
  sanitizeCatalogProductForReseller,
  validateProductCompliance,
} from './catalog.ts';

test('M4 canonical demo catalog separates Starter & Pro from Pro Only strictly (including CODM Top-Ups)', () => {
  assert.equal(CANONICAL_DEMO_PRODUCTS.length, 9);
  const starterItems = CANONICAL_DEMO_PRODUCTS.filter(
    (p) => p.subscriptionEligibility === 'starter_and_pro',
  );
  assert.deepEqual(
    starterItems.map((p) => p.category),
    ['Virtual numbers', 'Mobile airtime and data'],
  );
  const codm = CANONICAL_DEMO_PRODUCTS.find((p) => p.productId === 'prod-09');
  assert.ok(codm);
  assert.equal(codm.category, 'Gaming products');
  assert.equal(codm.subscriptionEligibility, 'pro_only');
  assert.equal(codm.isDemoData, true);
  assert.ok(CANONICAL_DEMO_PRODUCTS.every((p) => p.isDemoData === true));
});

test('M4 compliance filter blocks stolen, cracked, fake engagement, and unapproved categories', () => {
  assert.equal(
    validateProductCompliance({
      name: 'Verified USA Business Number',
      description: 'Dedicated corporate support line.',
      category: 'Virtual numbers',
    }).valid,
    true,
  );

  assert.equal(
    validateProductCompliance({
      name: 'Cheap cracked streaming account',
      description: 'Login share',
      category: 'Digital gift cards',
    }).valid,
    false,
  );

  assert.equal(
    validateProductCompliance({
      name: 'Instagram fake followers pack',
      description: 'Automated bots',
      category: 'Social media services',
    }).valid,
    false,
  );

  assert.equal(
    validateProductCompliance({
      name: 'TikTok Growth Bot Package',
      description: 'Instant engagement bot for pages.',
      category: 'Social media services',
    }).valid,
    false,
  );

  assert.equal(
    validateProductCompliance({
      name: 'Instagram Promotion Bundle',
      description: 'Includes fake engagement and guaranteed organic growth every week.',
      category: 'Social media services',
    }).valid,
    false,
  );

  assert.equal(
    validateProductCompliance({
      name: 'Eligible Instagram & TikTok Campaign Promotion',
      description: 'Compliant promotional package for business pages via approved supplier partners.',
      category: 'Social media services',
    }).valid,
    true,
  );

  assert.equal(
    validateProductCompliance({
      name: 'Valid service',
      description: 'Clean desc',
      category: 'Crypto Mixing',
    }).valid,
    false,
  );
});

test('M4 integer kobo unit economics and reseller sanitization never expose supplier secrets', () => {
  const econ = calculateKoboUnitEconomics({
    supplierCostKobo: 610000, // ₦6,100
    sellingPriceKobo: 850000, // ₦8,500
    platformFeeRateBps: 250, // 2.5% -> 21,250 kobo (₦212.50)
  });
  assert.equal(econ.markupAmountKobo, 240000);
  assert.equal(econ.feeKobo, 21250);
  assert.equal(econ.grossMarginKobo, 218750);

  const sanitized = sanitizeCatalogProductForReseller(
    {
      name: 'Custom Domain Email',
      description: 'Business inbox',
      category: 'Email addresses',
      supplierId: 'sup-1',
      supplierDisplayName: 'MailPartner',
      supplierEmail: 'confidential-owner@supplier.internal',
      supplierApiSecret: 'sk_live_secret',
      supplierCostKobo: 480000,
      suggestedSellingPriceKobo: 850000,
      status: 'active',
    },
    'prod-sup-1',
  );
  assert.equal('supplierEmail' in sanitized, false);
  assert.equal('supplierApiSecret' in sanitized, false);
  assert.equal(sanitized.subscriptionEligibility, 'pro_only');
});

test('M4 Product Selection Assistant flags Starter locks while computing kobo margins', () => {
  const starterRecs = buildProductAssistantRecommendations({
    planId: 'starter',
    catalog: CANONICAL_DEMO_PRODUCTS,
    markupPercent: 50,
  });
  const unlockedCount = starterRecs.filter((r) => r.eligibleForPlan).length;
  const lockedCount = starterRecs.filter((r) => r.lockedByPlan).length;
  assert.equal(unlockedCount, 2);
  assert.equal(lockedCount, 7);
});
