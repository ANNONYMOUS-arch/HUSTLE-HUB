import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionOrderStatus,
  computeOrderFinancialSnapshotKobo,
  estimatePaystackGatewayFeeKobo,
  getOrderFeeBreakdownKobo,
  InsufficientSellingMarginError,
  isOrderEligibleForRefund,
  summarizeResellerOrdersKobo,
  type OrderRecord,
} from './orders.ts';

test('M5/Option A integer kobo financial snapshot separates platform fee, estimated Paystack fee, and reseller earnings without customer surcharge', () => {
  const snap = computeOrderFinancialSnapshotKobo({
    unitSellingPriceKobo: 850000, // ₦8,500
    unitCostKobo: 610000, // ₦6,100
    quantity: 3,
    platformFeeRateBps: 250, // 2.5%
  });

  // 25,500 NGN -> platformFee = 63,750 kobo (₦637.50); Paystack = 1.5% (38,250) + ₦100 (10,000) = 48,250 kobo
  assert.equal(snap.totalAmountKobo, 2550000); // ₦25,500 (zero customer surcharge)
  assert.equal(snap.totalCostKobo, 1830000); // ₦18,300
  assert.equal(snap.platformFeeKobo, 63750);
  assert.equal(snap.gatewayFeeKobo, 48250);
  assert.equal(snap.gatewayFeeEstimated, true);
  assert.equal(snap.totalFeesKobo, 112000);
  assert.equal(snap.feeKobo, 112000);
  assert.equal(snap.grossMarginKobo, 608000); // 2,550,000 - 1,830,000 - 112,000
  assert.equal(snap.resellerEarningsKobo, 608000);
  assert.equal(snap.currency, 'NGN');

  // Verify Paystack NGN 100 waiver below NGN 2,500 and NGN 2,000 cap
  assert.equal(estimatePaystackGatewayFeeKobo(200_000), 3_000); // 1.5% of ₦2,000, flat waived
  assert.equal(estimatePaystackGatewayFeeKobo(250_000), 13_750); // 1.5% of ₦2,500 + ₦100
  assert.equal(estimatePaystackGatewayFeeKobo(20_000_000), 200_000); // Capped at ₦2,000

  // Reject checkout when selling price cannot cover wholesale cost + platform fee + gateway fee
  assert.throws(
    () =>
      computeOrderFinancialSnapshotKobo({
        unitSellingPriceKobo: 620_000, // ₦6,200 cannot cover ₦6,100 + ₦155 + ₦193
        unitCostKobo: 610_000,
        quantity: 1,
        platformFeeRateBps: 250,
      }),
    (err: unknown) => err instanceof InsufficientSellingMarginError && err.code === 'INSUFFICIENT_SELLING_MARGIN',
  );

  // Legacy historical order without Option A fields remains cleanly readable
  const legacyBreakdown = getOrderFeeBreakdownKobo({
    totalAmountKobo: 850_000,
    feeKobo: 21_250,
  });
  assert.equal(legacyBreakdown.isOptionAOrder, false);
  assert.equal(legacyBreakdown.totalFeesKobo, 21_250);
});

test('M5 order state machine enforces strict fulfilment & payment invariants', () => {
  // Cannot jump directly from pending_payment to completed or fulfilled
  assert.equal(canTransitionOrderStatus('pending_payment', 'completed'), false);
  assert.equal(canTransitionOrderStatus('pending_payment', 'fulfilled'), false);
  assert.equal(canTransitionOrderStatus('pending_payment', 'processing'), false);

  // Valid lifecycle flow
  assert.equal(canTransitionOrderStatus('pending_payment', 'paid'), true);
  assert.equal(canTransitionOrderStatus('paid', 'processing'), true);
  assert.equal(canTransitionOrderStatus('processing', 'fulfilled'), true);
  assert.equal(canTransitionOrderStatus('fulfilled', 'completed'), true);

  // Terminal states cannot transition
  assert.equal(canTransitionOrderStatus('failed', 'paid'), false);
  assert.equal(canTransitionOrderStatus('refunded', 'completed'), false);
  assert.equal(canTransitionOrderStatus('refunded', 'refund_pending'), false);
});

test('M5 summary excludes refunded, failed, and pending orders from completed net earnings', () => {
  const baseOrder: OrderRecord = {
    orderId: 'HH-ORD-1',
    storeId: 'store-1',
    storeSlug: 'demo-hub',
    storeName: 'Demo Hub',
    resellerId: 'reseller-1',
    customerUid: 'cust-1',
    customerName: 'Ada',
    customerEmail: 'ada@example.com',
    productId: 'prod-01',
    productName: 'Virtual Number',
    category: 'Virtual numbers',
    subscriptionEligibility: 'starter_and_pro',
    quantity: 1,
    unitSellingPriceKobo: 850000,
    unitCostKobo: 610000,
    platformFeeRateBps: 250,
    totalAmountKobo: 850000,
    totalCostKobo: 610000,
    feeKobo: 21250,
    grossMarginKobo: 218750,
    resellerEarningsKobo: 218750,
    currency: 'NGN',
    orderStatus: 'completed',
    paymentStatus: 'paid',
    fulfilmentStatus: 'delivered',
    previousOrderStatus: '',
    paymentReference: 'PAY-1',
    fulfilmentReference: 'FUL-1',
    fulfilmentNote: 'Sandbox',
    environment: 'sandbox',
    isDemoOrder: false,
  };

  const refundedOrder: OrderRecord = {
    ...baseOrder,
    orderId: 'HH-ORD-2',
    orderStatus: 'refunded',
    paymentStatus: 'refunded',
    fulfilmentStatus: 'cancelled',
  };

  const failedOrder: OrderRecord = {
    ...baseOrder,
    orderId: 'HH-ORD-3',
    orderStatus: 'failed',
    paymentStatus: 'failed',
    fulfilmentStatus: 'failed',
  };

  const pendingOrder: OrderRecord = {
    ...baseOrder,
    orderId: 'HH-ORD-4',
    orderStatus: 'pending_payment',
    paymentStatus: 'pending',
    fulfilmentStatus: 'unfulfilled',
  };

  const summary = summarizeResellerOrdersKobo([baseOrder, refundedOrder, failedOrder, pendingOrder]);
  assert.equal(summary.totalOrders, 4);
  assert.equal(summary.completedOrders, 1);
  assert.equal(summary.refundedOrders, 1);
  assert.equal(summary.failedOrders, 1);
  assert.equal(summary.pendingOrders, 1);
  assert.equal(summary.completedSalesKobo, 850000);
  assert.equal(summary.completedNetEarningsKobo, 218750);
  assert.equal(summary.refundedAmountKobo, 850000);

  assert.equal(isOrderEligibleForRefund(baseOrder), true);
  assert.equal(isOrderEligibleForRefund(refundedOrder), false);
  assert.equal(isOrderEligibleForRefund(failedOrder), false);
  assert.equal(isOrderEligibleForRefund(pendingOrder), false);
});
