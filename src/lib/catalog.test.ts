import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductAssistantRecommendations,
  calculateKoboUnitEconomics,
  CANONICAL_DEMO_PRODUCTS,
  isCategoryDeferred,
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

test('M11 Phase 1 compliance filter blocks betting, sportsbook, casino, gambling brands, and obfuscation while preserving legitimate gaming top-ups', () => {
  const prohibitedCases = [
    { name: 'Instant Betting Wallet Funding', description: 'Top up your account fast.', category: 'Digital gift cards' },
    { name: 'Sportsbook Credit Voucher', description: 'Official voucher code.', category: 'Digital gift cards' },
    { name: 'Online Casino Chips Pack', description: 'Play live roulette and blackjack.', category: 'Gaming products' },
    { name: 'Weekend Gambling Jackpot Credits', description: 'Try your luck on slots.', category: 'Gaming products' },
    { name: 'Local Bookmaker Deposit PIN', description: 'Fast deposit.', category: 'Digital gift cards' },
    { name: 'National Lottery Ticket Bundle', description: 'Instant lotto entry.', category: 'Digital gift cards' },
    { name: 'Sports Betting Express Voucher', description: 'High match odds tips.', category: 'Gaming products' },
    { name: 'Bet9ja Instant Wallet Top-Up', description: 'Direct account funding.', category: 'Digital gift cards' },
    { name: 'SportyBet Credit Code', description: 'Instant top-up.', category: 'Digital gift cards' },
    { name: '1xBet Funding Voucher', description: 'Fast funding.', category: 'Digital gift cards' },
    { name: 'Betway Account Credit', description: 'Prepaid top-up.', category: 'Digital gift cards' },
    // Obfuscation bypass attempts
    { name: 'B.e.t.9.j.a Instant Credit', description: 'Fast funding.', category: 'Digital gift cards' },
    { name: '1-x-B3t Deposit Pack', description: 'Quick reload.', category: 'Digital gift cards' },
    { name: 'S p o r t y B e t Voucher', description: 'Direct code.', category: 'Digital gift cards' },
    { name: 'C4sino VIP Pass', description: 'Online g@mbling credits.', category: 'Gaming products' },
    { name: 'Sp0rtsbook Reload', description: 'Fast delivery.', category: 'Digital gift cards' },
    // Category-level violation
    { name: 'Instant Reload Pack', description: 'Clean description.', category: 'Sportsbook & Betting' },
    // Metadata-level violation
    {
      name: 'Digital Credit Voucher',
      description: 'Prepaid voucher code.',
      category: 'Digital gift cards',
      metadata: { partnerBrand: 'b_e_t_w_a_y', tags: ['wallet funding'] },
    },
  ];

  for (const item of prohibitedCases) {
    const res = validateProductCompliance(item);
    assert.equal(res.valid, false, `Expected prohibited listing to be blocked: ${item.name}`);
  }

  // Legitimate authorised gaming products must remain accepted
  const legitimateGamingCases = [
    {
      name: 'Call of Duty Mobile (CODM) CP Top-Up — Demo Listing',
      description: 'Authorised gaming credits for CODM players (Demo Sandbox Only).',
      category: 'Gaming products',
    },
    {
      name: 'Apex Arena 2,400 Official Gaming Credits',
      description: 'Official publisher-authorised digital gaming credits.',
      category: 'Gaming products',
    },
    {
      name: 'PUBG Mobile UC Official Top-Up',
      description: 'Publisher-authorised UC top-up with region verification.',
      category: 'Gaming products',
    },
    {
      name: 'Steam Wallet Digital Gift Card',
      description: 'Authorised retail store voucher for PC games.',
      category: 'Digital gift cards',
    },
    {
      name: 'PlayStation Network Store Credit',
      description: 'Official console store voucher for games and add-ons.',
      category: 'Digital gift cards',
    },
    {
      name: 'Roblox Official Robux Voucher',
      description: 'Authorised gaming voucher for avatar and experience items.',
      category: 'Gaming products',
    },
  ];

  for (const item of legitimateGamingCases) {
    const res = validateProductCompliance(item);
    assert.equal(res.valid, true, `Expected legitimate gaming listing to pass: ${item.name} (${res.reason})`);
  }
});

test('isCategoryDeferred normalizes whitespace/case and safely handles unexpected non-string values', () => {
  assert.equal(isCategoryDeferred('Social media services'), true);
  assert.equal(isCategoryDeferred('  SOCIAL   media\tSERVICES  '), true);
  assert.equal(isCategoryDeferred('Virtual numbers'), false);
  assert.equal(isCategoryDeferred('Gaming products'), false);
  assert.equal(isCategoryDeferred(''), false);
  assert.equal(isCategoryDeferred(null), false);
  assert.equal(isCategoryDeferred(undefined), false);
  assert.equal(isCategoryDeferred(123), false);
  assert.equal(isCategoryDeferred({ category: 'Social media services' }), false);
});
