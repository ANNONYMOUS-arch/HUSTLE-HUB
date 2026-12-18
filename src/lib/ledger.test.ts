import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminAdjustmentLedgerTransaction,
  buildOrderPaymentLedgerTransaction,
  buildOrderRefundReversalLedgerTransaction,
  buildOrderSettlementLedgerTransaction,
  buildWithdrawalCompleteLedgerTransaction,
  buildWithdrawalReleaseLedgerTransaction,
  buildWithdrawalReserveLedgerTransaction,
  computeMonthlyStatementFromLedger,
  computeWalletSummaryFromLedger,
  createBalancedLedgerTransaction,
  LedgerValidationError,
  validateBalancedLedgerEntries,
} from './ledger.ts';
import type { OrderRecord } from './orders.ts';

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'HH-ORD-20261216-TEST-12345',
    storeId: 'uid-reseller-1',
    storeSlug: 'alpha-store',
    storeName: 'Alpha Digital',
    resellerId: 'uid-reseller-1',
    customerUid: 'uid-buyer-1',
    customerName: 'Tunde Bello',
    customerEmail: 'tunde@example.com',
    productId: 'prod-01',
    productName: 'Business Virtual Number',
    category: 'Virtual numbers',
    subscriptionEligibility: 'starter_and_pro',
    quantity: 1,
    unitSellingPriceKobo: 1000000, // ₦10,000
    unitCostKobo: 600000, // ₦6,000
    platformFeeRateBps: 500, // 5% = ₦500 (50,000 kobo)
    totalAmountKobo: 1000000,
    totalCostKobo: 600000,
    feeKobo: 50000,
    grossMarginKobo: 350000,
    resellerEarningsKobo: 350000, // ₦3,500
    currency: 'NGN',
    orderStatus: 'paid',
    paymentStatus: 'paid',
    fulfilmentStatus: 'queued',
    previousOrderStatus: '',
    paymentReference: 'HH-ORDPAY-1',
    fulfilmentReference: '',
    fulfilmentNote: 'Paid',
    environment: 'sandbox',
    isDemoOrder: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

test('M6 double-entry validation rejects unbalanced, non-integer, or non-positive entries', () => {
  assert.throws(
    () =>
      validateBalancedLedgerEntries([
        { accountCode: 'customer_clearing', direction: 'debit', amountKobo: 10000, memo: 'Debit' },
        { accountCode: 'reseller_pending_earnings', direction: 'credit', amountKobo: 9000, memo: 'Credit' },
      ]),
    (err: unknown) =>
      err instanceof LedgerValidationError && err.code === 'LEDGER_UNBALANCED_TRANSACTION',
  );

  assert.throws(
    () =>
      validateBalancedLedgerEntries([
        { accountCode: 'customer_clearing', direction: 'debit', amountKobo: 100.5, memo: 'Float' },
        { accountCode: 'reseller_pending_earnings', direction: 'credit', amountKobo: 100.5, memo: 'Float' },
      ]),
    (err: unknown) =>
      err instanceof LedgerValidationError && err.code === 'LEDGER_NON_INTEGER_OR_NON_POSITIVE',
  );

  const valid = createBalancedLedgerTransaction({
    transactionId: 'HH-LGR-TEST-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    category: 'adjustment',
    description: 'Balanced check',
    idempotencyKey: 'check-1',
    entries: [
      { accountCode: 'ledger_adjustment_pool', direction: 'debit', amountKobo: 50000, memo: 'Pool' },
      { accountCode: 'reseller_available_balance', direction: 'credit', amountKobo: 50000, memo: 'Reseller' },
    ],
  });
  assert.equal(valid.totalDebitKobo, 50000);
  assert.equal(valid.totalCreditKobo, 50000);
  assert.equal(valid.posted, true);
  assert.equal(valid.immutable, true);
});

test('M6 pending earnings vs available balance, settlement, and refund reversals reconcile exactly in kobo', () => {
  const paidOrder = makeOrder();
  const payTx = buildOrderPaymentLedgerTransaction({
    order: paidOrder,
    actorUid: 'uid-buyer-1',
    occurredAtIso: '2026-12-10T10:00:00.000Z',
  });
  assert.equal(payTx.totalDebitKobo, 1000000);
  assert.equal(payTx.totalCreditKobo, 1000000);

  // Paid but not yet completed -> earnings sit in Pending, Available stays 0
  const beforeSettlement = computeWalletSummaryFromLedger([payTx], '2026-12');
  assert.equal(beforeSettlement.pendingEarningsKobo, 350000);
  assert.equal(beforeSettlement.availableBalanceKobo, 0);
  assert.equal(beforeSettlement.grossSalesKobo, 1000000);
  assert.equal(beforeSettlement.productCostsKobo, 600000);
  assert.equal(beforeSettlement.platformFeesKobo + beforeSettlement.paymentFeesKobo, 50000);

  // Cannot settle an uncompleted order
  assert.throws(
    () => buildOrderSettlementLedgerTransaction({ order: paidOrder, actorUid: 'uid-reseller-1' }),
    (err: unknown) => err instanceof LedgerValidationError,
  );

  // Order completed -> settles pending into available balance
  const completedOrder = makeOrder({ orderStatus: 'completed', fulfilmentStatus: 'delivered' });
  const settleTx = buildOrderSettlementLedgerTransaction({
    order: completedOrder,
    actorUid: 'uid-reseller-1',
    occurredAtIso: '2026-12-11T10:00:00.000Z',
  });
  assert.equal(settleTx.totalDebitKobo, 350000);
  assert.equal(settleTx.totalCreditKobo, 350000);

  const afterSettlement = computeWalletSummaryFromLedger([payTx, settleTx], '2026-12');
  assert.equal(afterSettlement.pendingEarningsKobo, 0);
  assert.equal(afterSettlement.availableBalanceKobo, 350000);
  assert.equal(afterSettlement.totalCompletedEarningsKobo, 350000);

  // Refund reversal on already-settled order deducts available balance and creates reversal reference
  const refundTx = buildOrderRefundReversalLedgerTransaction({
    order: makeOrder({ orderStatus: 'refunded', paymentStatus: 'refunded' }),
    actorUid: 'uid-admin-1',
    alreadySettled: true,
    originalTransactionId: payTx.transactionId,
    occurredAtIso: '2026-12-12T10:00:00.000Z',
  });
  assert.equal(refundTx.reversalOfTransactionId, payTx.transactionId);
  assert.equal(refundTx.totalDebitKobo, 1000000);
  assert.equal(refundTx.totalCreditKobo, 1000000);

  const afterRefund = computeWalletSummaryFromLedger([payTx, settleTx, refundTx], '2026-12');
  assert.equal(afterRefund.availableBalanceKobo, 0);
  assert.equal(afterRefund.pendingEarningsKobo, 0);
  assert.equal(afterRefund.totalCompletedEarningsKobo, 0);
  assert.equal(afterRefund.refundAdjustmentsKobo, 1000000);
});

test('M6 monthly statements compute opening/closing balances deterministically across months and withdrawals', () => {
  const ordNov = makeOrder({
    orderId: 'HH-ORD-NOV-1',
    orderStatus: 'completed',
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-16T10:00:00.000Z',
  });
  const novPay = buildOrderPaymentLedgerTransaction({
    order: ordNov,
    actorUid: 'uid-buyer-1',
    occurredAtIso: '2026-11-15T10:00:00.000Z',
  });
  const novSettle = buildOrderSettlementLedgerTransaction({
    order: ordNov,
    actorUid: 'uid-reseller-1',
    occurredAtIso: '2026-11-16T10:00:00.000Z',
  });

  const decAdj = buildAdminAdjustmentLedgerTransaction({
    adjustmentId: 'ADJ-1',
    resellerId: 'uid-reseller-1',
    adminUid: 'uid-admin-1',
    direction: 'credit',
    amountKobo: 50000, // +₦500
    reason: 'Sandbox fee credit',
    occurredAtIso: '2026-12-03T12:00:00.000Z',
  });
  const wdRes = buildWithdrawalReserveLedgerTransaction({
    withdrawalId: 'WD-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 150000, // -₦1,500
    occurredAtIso: '2026-12-05T12:00:00.000Z',
  });
  const wdComp = buildWithdrawalCompleteLedgerTransaction({
    withdrawalId: 'WD-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-admin-1',
    amountKobo: 150000,
    occurredAtIso: '2026-12-06T12:00:00.000Z',
  });
  // Second withdrawal reserved & released -> net zero impact
  const wdRes2 = buildWithdrawalReserveLedgerTransaction({
    withdrawalId: 'WD-2',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 100000,
    occurredAtIso: '2026-12-08T12:00:00.000Z',
  });
  const wdRel2 = buildWithdrawalReleaseLedgerTransaction({
    withdrawalId: 'WD-2',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-admin-1',
    amountKobo: 100000,
    reversalOfTransactionId: wdRes2.transactionId,
    reason: 'Rejected test',
    occurredAtIso: '2026-12-09T12:00:00.000Z',
  });

  const ledger = [novPay, novSettle, decAdj, wdRes, wdComp, wdRes2, wdRel2];
  const novStmt = computeMonthlyStatementFromLedger(ledger, '2026-11');
  const decStmt = computeMonthlyStatementFromLedger(ledger, '2026-12');

  assert.equal(novStmt.openingBalanceKobo, 0);
  assert.equal(novStmt.closingBalanceKobo, 350000);

  assert.equal(decStmt.openingBalanceKobo, novStmt.closingBalanceKobo);
  assert.equal(decStmt.adjustmentsKobo, 50000);
  assert.equal(decStmt.withdrawalsKobo, 150000);
  // 350,000 + 50,000 - 150,000 = 250,000 kobo
  assert.equal(decStmt.closingBalanceKobo, 250000);
});

import { reconcileResellerLedger } from './ledger.ts';

test('M8 Gate Phase 4: reconcileResellerLedger validates full lifecycle, post-withdrawal deficits, corrupted txns, and 2.5% vs gateway fee split', () => {
  // 1. Clean lifecycle with completed order + partial active withdrawal + cancelled withdrawal
  const ord1 = makeOrder({
    orderId: 'HH-ORD-REC-1',
    unitSellingPriceKobo: 5_000_000, // ₦50,000
    unitCostKobo: 3_000_000, // ₦30,000
    platformFeeRateBps: 250, // 2.5% = ₦1,250 (125,000 kobo)
    totalAmountKobo: 5_000_000,
    totalCostKobo: 3_000_000,
    feeKobo: 125_000,
    grossMarginKobo: 1_875_000,
    resellerEarningsKobo: 1_875_000,
    orderStatus: 'completed',
    paymentStatus: 'paid',
  });
  const pay1 = buildOrderPaymentLedgerTransaction({
    order: ord1,
    actorUid: 'uid-buyer-1',
    occurredAtIso: '2026-12-10T10:00:00.000Z',
  });
  pay1.transactionId = 'lgr_pay_HH-ORD-REC-1';

  const stl1 = buildOrderSettlementLedgerTransaction({
    order: ord1,
    actorUid: 'uid-reseller-1',
    occurredAtIso: '2026-12-11T10:00:00.000Z',
  });
  stl1.transactionId = 'lgr_stl_HH-ORD-REC-1';

  const wdActive = buildWithdrawalReserveLedgerTransaction({
    withdrawalId: 'WD-ACTIVE-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 600_000, // ₦6,000 active pending review
    occurredAtIso: '2026-12-12T10:00:00.000Z',
  });
  wdActive.transactionId = 'lgr_wdr_WD-ACTIVE-1';

  const wdCanRes = buildWithdrawalReserveLedgerTransaction({
    withdrawalId: 'WD-CAN-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 500_000,
    occurredAtIso: '2026-12-12T11:00:00.000Z',
  });
  wdCanRes.transactionId = 'lgr_wdr_WD-CAN-1';
  const wdCanRel = buildWithdrawalReleaseLedgerTransaction({
    withdrawalId: 'WD-CAN-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 500_000,
    reversalOfTransactionId: wdCanRes.transactionId,
    reason: 'cancelled',
    occurredAtIso: '2026-12-12T12:00:00.000Z',
  });
  wdCanRel.transactionId = 'lgr_wrl_WD-CAN-1';

  const cleanReport = reconcileResellerLedger({
    resellerId: 'uid-reseller-1',
    orders: [ord1],
    transactions: [pay1, stl1, wdActive, wdCanRes, wdCanRel],
    withdrawals: [
      {
        withdrawalId: 'WD-ACTIVE-1',
        resellerId: 'uid-reseller-1',
        grossAmountKobo: 600_000,
        feeKobo: 5_000,
        netPayoutKobo: 595_000,
        status: 'pending_review',
        reservationTransactionId: wdActive.transactionId,
      },
      {
        withdrawalId: 'WD-CAN-1',
        resellerId: 'uid-reseller-1',
        grossAmountKobo: 500_000,
        feeKobo: 5_000,
        netPayoutKobo: 495_000,
        status: 'cancelled',
        reservationTransactionId: wdCanRes.transactionId,
        releaseTransactionId: wdCanRel.transactionId,
      },
    ],
  });

  assert.equal(cleanReport.reconciled, true);
  assert.equal(cleanReport.errorCount, 0);
  assert.equal(cleanReport.rawAccountBalancesKobo.availableBalanceKobo, 1_275_000);
  assert.equal(cleanReport.rawAccountBalancesKobo.reservedForWithdrawalKobo, 600_000);
  // ₦50,000 Paystack = 1.5% (₦750) + ₦100 = ₦850 (85,000 kobo); frozen 2.5% = ₦1,250 -> residual platform = ₦400 (40,000 kobo)
  assert.equal(cleanReport.feeReconciliation.ledgerPaymentProcessingFeeKobo, 85_000);
  assert.equal(cleanReport.feeReconciliation.ledgerPlatformFeeRevenueKobo, 40_000);

  // 2. Canonical ₦8,500 Virtual Number order: Paystack 1.5%+₦100 = ₦227.50 exceeds 2.5% = ₦212.50 -> ₦0 platform fee & ₦15 shortfall warning
  const canonicalSmallOrder = makeOrder({
    orderId: 'HH-ORD-8500',
    unitSellingPriceKobo: 850_000,
    unitCostKobo: 550_000,
    platformFeeRateBps: 250,
    totalAmountKobo: 850_000,
    totalCostKobo: 550_000,
    feeKobo: 21_250,
    grossMarginKobo: 278_750,
    resellerEarningsKobo: 278_750,
    orderStatus: 'paid',
    paymentStatus: 'paid',
  });
  const paySmall = buildOrderPaymentLedgerTransaction({
    order: canonicalSmallOrder,
    actorUid: 'uid-buyer-1',
    occurredAtIso: '2026-12-13T10:00:00.000Z',
  });
  paySmall.transactionId = 'lgr_pay_HH-ORD-8500';

  const feeReport = reconcileResellerLedger({
    resellerId: 'uid-reseller-1',
    orders: [canonicalSmallOrder],
    transactions: [paySmall],
    withdrawals: [],
  });
  assert.equal(feeReport.reconciled, true);
  assert.equal(feeReport.feeReconciliation.ledgerPlatformFeeRevenueKobo, 0);
  assert.equal(feeReport.feeReconciliation.ledgerPaymentProcessingFeeKobo, 21_250);
  assert.equal(feeReport.feeReconciliation.unallocatedGatewayFeeShortfallKobo, 1_500);
  assert.ok(
    feeReport.discrepancies.some((d) => d.code === 'GATEWAY_FEE_EXCEEDS_FROZEN_PLATFORM_FEE'),
  );

  // 3. Post-withdrawal refund deficit must NOT be hidden as 0 in reconciliation!
  const wdComp = buildWithdrawalCompleteLedgerTransaction({
    withdrawalId: 'WD-ACTIVE-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-admin-1',
    amountKobo: 600_000,
    occurredAtIso: '2026-12-13T11:00:00.000Z',
  });
  wdComp.transactionId = 'lgr_wdc_WD-ACTIVE-1';
  const refundOrd1 = makeOrder({
    ...ord1,
    orderStatus: 'refunded',
    paymentStatus: 'refunded',
  });
  const rev1 = buildOrderRefundReversalLedgerTransaction({
    order: refundOrd1,
    actorUid: 'uid-admin-1',
    alreadySettled: true,
    originalTransactionId: pay1.transactionId,
    occurredAtIso: '2026-12-13T12:00:00.000Z',
  });
  rev1.transactionId = 'lgr_rev_HH-ORD-REC-1';

  const deficitReport = reconcileResellerLedger({
    resellerId: 'uid-reseller-1',
    orders: [refundOrd1],
    transactions: [pay1, stl1, wdActive, wdComp, rev1],
    withdrawals: [
      {
        withdrawalId: 'WD-ACTIVE-1',
        resellerId: 'uid-reseller-1',
        grossAmountKobo: 600_000,
        feeKobo: 5_000,
        netPayoutKobo: 595_000,
        status: 'completed',
        reservationTransactionId: wdActive.transactionId,
        completionTransactionId: wdComp.transactionId,
      },
    ],
  });
  assert.equal(deficitReport.reconciled, false);
  assert.equal(deficitReport.rawAccountBalancesKobo.availableBalanceKobo, -600_000);
  assert.equal(deficitReport.walletSummaryComparison.clampedWalletAvailableKobo, 0);
  assert.ok(deficitReport.discrepancies.some((d) => d.code === 'NEGATIVE_AVAILABLE_BALANCE'));
});

test('Option A order ledger allocates exact separate platformFeeKobo and gatewayFeeKobo without legacy shortfall warnings', () => {
  const optionAOrder = makeOrder({
    orderId: 'HH-ORD-OPTA-1',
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
    orderStatus: 'completed',
    paymentStatus: 'paid',
    fulfilmentStatus: 'delivered',
  });

  const payTx = buildOrderPaymentLedgerTransaction({
    order: optionAOrder,
    actorUid: 'uid-buyer-1',
    occurredAtIso: '2026-12-14T10:00:00.000Z',
  });
  payTx.transactionId = 'lgr_pay_HH-ORD-OPTA-1';

  const stlTx = buildOrderSettlementLedgerTransaction({
    order: optionAOrder,
    actorUid: 'uid-reseller-1',
    occurredAtIso: '2026-12-14T12:00:00.000Z',
  });
  stlTx.transactionId = 'lgr_stl_HH-ORD-OPTA-1';

  const report = reconcileResellerLedger({
    resellerId: 'uid-reseller-1',
    orders: [optionAOrder],
    transactions: [payTx, stlTx],
    withdrawals: [],
  });

  assert.equal(report.reconciled, true);
  assert.equal(report.errorCount, 0);
  assert.equal(report.warningCount, 0);
  assert.equal(report.feeReconciliation.ledgerPlatformFeeRevenueKobo, 21_250);
  assert.equal(report.feeReconciliation.ledgerPaymentProcessingFeeKobo, 22_750);
  assert.equal(report.feeReconciliation.ledgerCombinedFeesKobo, 44_000);
  assert.equal(report.rawAccountBalancesKobo.availableBalanceKobo, 196_000);
});

