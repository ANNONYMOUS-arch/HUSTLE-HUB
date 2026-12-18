import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerKey,
  buildStorefrontQrUrl,
  buildTrackingDestinationPath,
  computeReferralRewardKobo,
  DEFAULT_REFERRAL_CONFIG,
  deriveStoreCustomersFromOrders,
  isStoreNoticeCurrentlyActive,
  validateReferralQualification,
  validateStoreNoticeContent,
} from './marketing.ts';
import type { OrderRecord } from './orders.ts';

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'ORD-1',
    resellerId: 'reseller-a',
    storeId: 'reseller-a',
    storeSlug: 'store-a',
    storeName: 'Store A',
    customerUid: 'cust-1',
    customerName: 'Chidi Buyer',
    customerEmail: 'chidi@example.com',
    productId: 'prod-01',
    productName: 'Virtual Number',
    category: 'Virtual numbers',
    subscriptionEligibility: 'starter_and_pro',
    quantity: 1,
    unitCostKobo: 500_000,
    unitSellingPriceKobo: 750_000,
    totalCostKobo: 500_000,
    totalAmountKobo: 750_000,
    platformFeeRateBps: 500,
    feeKobo: 37_500,
    grossMarginKobo: 250_000,
    resellerEarningsKobo: 212_500,
    currency: 'NGN',
    orderStatus: 'completed',
    paymentStatus: 'paid',
    fulfilmentStatus: 'delivered',
    previousOrderStatus: 'fulfilled',
    paymentReference: 'PAY-1',
    fulfilmentReference: 'FUL-1',
    fulfilmentNote: '',
    environment: 'sandbox',
    isDemoOrder: false,
    createdAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

test('M8 customer directory isolates by store, excludes refunded/failed spend, and applies privacy anonymization', () => {
  const orders: OrderRecord[] = [
    makeOrder({ orderId: 'ORD-1', totalAmountKobo: 750_000, orderStatus: 'completed', paymentStatus: 'paid' }),
    makeOrder({ orderId: 'ORD-2', totalAmountKobo: 750_000, orderStatus: 'refunded', paymentStatus: 'refunded' }),
    makeOrder({ orderId: 'ORD-3', resellerId: 'reseller-b', customerUid: 'cust-2', customerEmail: 'other@example.com' }),
  ];

  const listA = deriveStoreCustomersFromOrders('reseller-a', orders);
  assert.equal(listA.length, 1);
  assert.equal(listA[0].orderCount, 2);
  assert.equal(listA[0].paidOrderCount, 1);
  assert.equal(listA[0].totalSpendKobo, 750_000);

  const anonymized = deriveStoreCustomersFromOrders('reseller-a', orders, [
    {
      customerKey: buildCustomerKey('reseller-a', 'cust-1'),
      resellerId: 'reseller-a',
      status: 'anonymized',
    },
  ]);
  assert.equal(anonymized[0].customerName, 'Anonymized Customer');
  assert.equal(anonymized[0].customerEmail, 'redacted@privacy.local');
});

test('M8 QR destinations, store notice safety validation, and expiry checks work accurately', () => {
  const qrUrl = buildStorefrontQrUrl('https://hustlehub.app/', 'ada-store', 'trk_abc123');
  assert.equal(qrUrl, 'https://hustlehub.app/orders?store=ada-store&trk=trk_abc123');
  assert.equal(
    buildTrackingDestinationPath('ada-store', 'trk_abc123'),
    '/orders?store=ada-store&trk=trk_abc123',
  );

  assert.equal(
    validateStoreNoticeContent({
      title: 'Holiday Promo',
      message: 'Instant virtual numbers active all weekend.',
    }).valid,
    true,
  );
  assert.equal(
    validateStoreNoticeContent({
      title: 'Click link',
      message: 'Pay via https://evil.example.com instead',
    }).valid,
    false,
  );

  const nowMs = Date.parse('2026-12-16T12:00:00.000Z');
  assert.equal(
    isStoreNoticeCurrentlyActive({ enabled: true, expiresAt: '2026-12-20T00:00:00.000Z' }, nowMs),
    true,
  );
  assert.equal(
    isStoreNoticeCurrentlyActive({ enabled: true, expiresAt: '2026-12-10T00:00:00.000Z' }, nowMs),
    false,
  );
});

test('M8 referral reward caps at order earnings, blocks self-referrals, and excludes refunded orders', () => {
  const config = {
    resellerId: 'reseller-a',
    ...DEFAULT_REFERRAL_CONFIG,
    enabled: true,
    rewardType: 'fixed_kobo' as const,
    rewardValue: 500_000, // ₦5,000 configured, but must cap to 50% of ₦2,125 earnings = 106,250
    maxRewardPerOrderKobo: 500_000,
    minimumOrderAmountKobo: 100_000,
    updatedAt: '2026-12-16T00:00:00.000Z',
  };

  const capped = computeReferralRewardKobo({
    config,
    orderTotalAmountKobo: 750_000,
    orderResellerEarningsKobo: 212_500,
  });
  assert.equal(capped, 106_250);

  const selfRef = validateReferralQualification({
    config,
    referrerUid: 'user-1',
    referrerEmail: 'user1@example.com',
    customerUid: 'user-1',
    customerEmail: 'user1@example.com',
    orderStatus: 'completed',
    paymentStatus: 'paid',
    orderTotalAmountKobo: 750_000,
    orderResellerEarningsKobo: 212_500,
    hasPriorReferralForCustomerInStore: false,
  });
  assert.equal(selfRef.qualified, false);
  assert.equal(selfRef.code, 'SELF_REFERRAL_BLOCKED');

  const refundedRef = validateReferralQualification({
    config,
    referrerUid: 'referrer-9',
    referrerEmail: 'ref@example.com',
    customerUid: 'cust-1',
    customerEmail: 'cust@example.com',
    orderStatus: 'refunded',
    paymentStatus: 'refunded',
    orderTotalAmountKobo: 750_000,
    orderResellerEarningsKobo: 212_500,
    hasPriorReferralForCustomerInStore: false,
  });
  assert.equal(refundedRef.qualified, false);
  assert.equal(refundedRef.code, 'REFUNDED_ORDER_EXCLUDED');
});
