import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMarkupPricing,
  calculateStoreReadiness,
  createInitialStoreDraft,
  getEffectiveProductSellingPrice,
  getEligibleProductsForPlan,
  isProductEligibleForPlan,
  validateWizardStep,
} from './storeWizard.ts';
import { DEMO_CATALOG_PRODUCTS } from '../data/mockCatalog.ts';

test('calculateMarkupPricing computes markup amount, customer price, estimated fee, and gross margin', () => {
  const result = calculateMarkupPricing({
    supplierCostNaira: 2000,
    markupPercent: 50,
    estimatedFeePercent: 2.5,
  });

  assert.equal(result.supplierCostNaira, 2000);
  assert.equal(result.markupAmountNaira, 1000);
  assert.equal(result.customerSellingPriceNaira, 3000);
  assert.equal(result.estimatedFeeNaira, 75);
  assert.equal(result.estimatedGatewayFeeNaira, 145);
  assert.equal(result.estimatedGrossMarginNaira, 925);
  assert.equal(result.estimatedGrossMarginPercent, 30.8);
  assert.equal(result.estimatedNetMarginAfterGatewayNaira, 780);
});

test('Starter vs Pro product eligibility strictly restricts Pro Only categories on Starter', () => {
  assert.equal(isProductEligibleForPlan('Starter & Pro', 'starter'), true);
  assert.equal(isProductEligibleForPlan('Pro Only', 'starter'), false);
  assert.equal(isProductEligibleForPlan('Pro Only', 'pro'), true);

  const starterProducts = getEligibleProductsForPlan('starter');
  const proProducts = getEligibleProductsForPlan('pro');
  assert.equal(starterProducts.length, 2);
  assert.equal(proProducts.length, 9);
});

test('Starter uses store default markup only while Pro honors per-product custom selling price', () => {
  const virtualNumber = DEMO_CATALOG_PRODUCTS[0];
  const baseDraft = createInitialStoreDraft({ uid: 'user-1', intendedPlanId: 'starter' });
  baseDraft.defaultMarkupPercent = 50;
  baseDraft.productPriceOverrides[virtualNumber.id] = 15000;

  // On Starter, per-product override is ignored
  const starterPrice = getEffectiveProductSellingPrice(virtualNumber, baseDraft);
  assert.equal(starterPrice.customerSellingPriceNaira, Math.round(virtualNumber.wholesaleNaira * 1.5));

  // On Pro, per-product override applies
  const proDraft = { ...baseDraft, intendedPlanId: 'pro' as const };
  const proPrice = getEffectiveProductSellingPrice(virtualNumber, proDraft);
  assert.equal(proPrice.customerSellingPriceNaira, 15000);
});

test('calculateStoreReadiness accurately reflects completed checks and readiness percentage', () => {
  const draft = createInitialStoreDraft({ uid: 'user-2', email: 'reseller@example.com' });
  const initialReadiness = calculateStoreReadiness(draft, false);
  assert.equal(initialReadiness.totalChecks, 7);
  assert.equal(initialReadiness.completedCount, 4); // appearance, markup, products, plan intent
  assert.equal(initialReadiness.scorePercent, 57);

  draft.storeName = 'Kemi Digital Hub';
  draft.storeSlug = 'kemi-digital-hub';
  draft.description = 'Fast virtual numbers and airtime bundles for local entrepreneurs.';
  const completeReadiness = calculateStoreReadiness(draft, true);
  assert.equal(completeReadiness.completedCount, 7);
  assert.equal(completeReadiness.scorePercent, 100);
});

test('validateWizardStep enforces Step 1, Step 3, and Step 4 requirements', () => {
  const draft = createInitialStoreDraft({ uid: 'user-3' });
  const step1Bad = validateWizardStep(1, draft);
  assert.equal(step1Bad.valid, false);
  assert.ok(step1Bad.errors.storeName);
  assert.ok(step1Bad.errors.storeSlug);
  assert.ok(step1Bad.errors.description);

  draft.storeName = 'Apex Digital';
  draft.storeSlug = 'apex-digital';
  draft.description = 'Authorised virtual numbers and prepaid mobile data bundles.';
  assert.equal(validateWizardStep(1, draft).valid, true);

  draft.defaultMarkupPercent = 0;
  assert.equal(validateWizardStep(3, draft).valid, false);
  draft.defaultMarkupPercent = 75;
  assert.equal(validateWizardStep(3, draft).valid, true);

  draft.selectedProductIds = [];
  assert.equal(validateWizardStep(4, draft).valid, false);
});
