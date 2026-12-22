import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalyticsCsvExport,
  buildBusinessAnalyticsReport,
  buildSmartProfitEngineReport,
  escapeCsvCell,
  resolveAnalyticsDateRange,
} from './analytics.ts';
import { CANONICAL_DEMO_PRODUCTS } from './catalog.ts';
import {
  buildOrderPaymentLedgerTransaction,
  buildOrderSettlementLedgerTransaction,
  buildWithdrawalReserveLedgerTransaction,
} from './ledger.ts';
import type { OrderRecord } from './orders.ts';

function makeAnalyticsOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'HH-ORD-ANL-1',
    storeId: 'uid-reseller-1',
    storeSlug: 'alpha-store',
    storeName: 'Alpha Digital',
    resellerId: 'uid-reseller-1',
    customerUid: 'uid-buyer-1',
    customerName: 'Chidi Okafor',
    customerEmail: 'chidi@example.com',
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
    previousOrderStatus: '',
    paymentReference: 'PAY-1',
    fulfilmentReference: 'FUL-1',
    fulfilmentNote: 'Delivered',
    environment: 'sandbox',
    isDemoOrder: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T11:00:00.000Z',
    ...overrides,
  };
}

test('M9.1 date range resolver supports all 8 presets and custom date range cleanly in UTC', () => {
  const fixedNow = new Date('2026-12-15T14:30:00.000Z');
  assert.equal(resolveAnalyticsDateRange({ preset: 'today', now: fixedNow }).startIso, '2026-12-15');
  assert.equal(resolveAnalyticsDateRange({ preset: 'yesterday', now: fixedNow }).startIso, '2026-12-14');
  assert.equal(resolveAnalyticsDateRange({ preset: '7d', now: fixedNow }).startIso, '2026-12-09');
  assert.equal(resolveAnalyticsDateRange({ preset: '30d', now: fixedNow }).startIso, '2026-11-16');
  assert.equal(resolveAnalyticsDateRange({ preset: '90d', now: fixedNow }).startIso, '2026-09-17');
  assert.equal(resolveAnalyticsDateRange({ preset: 'this_month', now: fixedNow }).startIso, '2026-12-01');
  const lastMonth = resolveAnalyticsDateRange({ preset: 'last_month', now: fixedNow });
  assert.equal(lastMonth.startIso, '2026-11-01');
  assert.equal(lastMonth.endIso, '2026-11-30');
  assert.equal(resolveAnalyticsDateRange({ preset: 'all', now: fixedNow }).startMs, null);
  const custom = resolveAnalyticsDateRange({
    preset: 'custom',
    startDate: '2026-12-01',
    endDate: '2026-12-05',
    now: fixedNow,
  });
  assert.equal(custom.startIso, '2026-12-01');
  assert.equal(custom.endIso, '2026-12-05');
});

test('M9.1/M9.2/M9.4/M9.5 analytics aggregates Option A + legacy orders, includes CODM when sold, excludes refunds, and respects anonymization', () => {
  const codmOrder = makeAnalyticsOrder({
    orderId: 'HH-ORD-CODM-1',
    customerUid: 'uid-buyer-1',
    customerName: '=cmd|calc',
    customerEmail: 'chidi@example.com',
    productId: 'prod-09',
    productName: 'Call of Duty Mobile (CODM) CP Top-Up — Demo Listing',
    category: 'Gaming products',
    subscriptionEligibility: 'pro_only',
    unitSellingPriceKobo: 1_020_000,
    unitCostKobo: 680_000,
    platformFeeKobo: 25_500,
    gatewayFeeKobo: 25_300,
    gatewayFeeEstimated: true,
    totalFeesKobo: 50_800,
    totalAmountKobo: 1_020_000,
    totalCostKobo: 680_000,
    feeKobo: 50_800,
    grossMarginKobo: 289_200,
    resellerEarningsKobo: 289_200,
    trackingLinkId: 'trk-1',
    trackingToken: 'tok-1',
    createdAt: '2026-12-12T10:00:00.000Z',
  });

  // Legacy historical order without Option A split fields
  const legacyOrder = makeAnalyticsOrder({
    orderId: 'HH-ORD-LEG-1',
    customerUid: 'uid-buyer-2',
    customerName: 'Amina Musa',
    customerEmail: 'amina@example.com',
    platformFeeKobo: undefined,
    gatewayFeeKobo: undefined,
    gatewayFeeEstimated: undefined,
    totalFeesKobo: undefined,
    feeKobo: 21_250,
    grossMarginKobo: 218_750,
    resellerEarningsKobo: 218_750,
    createdAt: '2026-12-11T10:00:00.000Z',
  });

  const refundedOrder = makeAnalyticsOrder({
    orderId: 'HH-ORD-REF-1',
    customerUid: 'uid-buyer-3',
    customerName: 'Tolu Ade',
    customerEmail: 'tolu@example.com',
    orderStatus: 'refunded',
    paymentStatus: 'refunded',
    fulfilmentStatus: 'cancelled',
    createdAt: '2026-12-13T10:00:00.000Z',
  });

  const report = buildBusinessAnalyticsReport({
    resellerId: 'uid-reseller-1',
    orders: [codmOrder, legacyOrder, refundedOrder],
    catalog: CANONICAL_DEMO_PRODUCTS,
    trackingLinks: [
      {
        linkId: 'trk-1',
        resellerId: 'uid-reseller-1',
        storeSlug: 'alpha-store',
        label: 'WhatsApp Gaming Promo',
        campaign: 'codm_dec',
        channel: 'whatsapp',
        token: 'tok-1',
        destinationPath: '/orders?store=alpha-store&trk=tok-1',
        active: true,
        totalVisits: 20,
        uniqueVisits: 10,
        attributedOrders: 1,
        attributedRevenueKobo: 1_020_000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    referrals: [
      {
        referralId: 'ref-1',
        resellerId: 'uid-reseller-1',
        orderId: 'HH-ORD-CODM-1',
        referrerUid: 'uid-ref-1',
        referrerEmail: 'partner@example.com',
        referredCustomerUid: 'uid-buyer-1',
        referredCustomerEmail: 'chidi@example.com',
        referralCode: 'HHREF-DEC1',
        rewardAmountKobo: 50_000,
        orderEarningsKobo: 289_200,
        status: 'qualified',
        rejectionReason: '',
        createdAt: '2026-12-12T10:05:00.000Z',
      },
      {
        referralId: 'ref-2',
        resellerId: 'uid-reseller-1',
        orderId: 'HH-ORD-REF-1',
        referrerUid: 'uid-ref-1',
        referrerEmail: 'partner@example.com',
        referredCustomerUid: 'uid-buyer-3',
        referredCustomerEmail: 'tolu@example.com',
        referralCode: 'HHREF-DEC1',
        rewardAmountKobo: 0,
        orderEarningsKobo: 0,
        status: 'reversed_refund',
        rejectionReason: 'Order refunded',
        createdAt: '2026-12-13T10:05:00.000Z',
      },
    ],
    customerOverrides: [
      {
        customerKey: 'cust_uid-reseller-1_uid-buyer-2',
        resellerId: 'uid-reseller-1',
        displayName: 'Anonymized Customer',
        notes: 'GDPR erase',
        status: 'anonymized',
      },
    ],
    filters: { preset: 'all' },
  });

  // 2 paid active orders (CODM 1,020,000 + Legacy 850,000) = 1,870,000 kobo; refunded excluded!
  assert.equal(report.kpis.paidOrdersCount, 2);
  assert.equal(report.kpis.refundedOrdersCount, 1);
  assert.equal(report.kpis.grossPaidRevenueKobo, 1_870_000);
  assert.equal(report.kpis.netProfitKobo, 507_950); // 289,200 + 218,750
  assert.equal(report.kpis.refundedRevenueKobo, 850_000);

  // CODM appears in product performance & product margin chart because it has verified sales
  const codmPerf = report.productPerformance.find((p) => p.productId === 'prod-09');
  assert.ok(codmPerf);
  assert.equal(codmPerf.paidOrders, 1);
  assert.equal(codmPerf.isDemoData, true);
  assert.equal(codmPerf.netProfitKobo, 289_200);
  assert.ok(report.charts.productMarginSeries.some((p) => p.productId === 'prod-09'));

  // 6 charts populated
  assert.equal(report.charts.customerSplitSeries.length, 2);
  assert.equal(report.charts.marketingFunnelSeries.length, 4);
  assert.equal(report.marketingAnalytics.attributedOrdersCount, 1);
  assert.equal(report.marketingAnalytics.attributedConversionRatePercent, 10); // 1/10
  assert.equal(report.marketingAnalytics.referralsSummary.qualifiedCount, 1);
  assert.equal(report.marketingAnalytics.referralsSummary.netQualifiedRewardsKobo, 50_000);

  // M9.6 CSV formula injection prevention & PII protection
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  const pnlExport = buildAnalyticsCsvExport({ reportType: 'pnl', report });
  assert.ok(pnlExport.csv.includes('18700.00'));
  assert.ok(pnlExport.csv.includes('5079.50'));

  const custExport = buildAnalyticsCsvExport({ reportType: 'customers_summary', report });
  // Must NOT expose raw customer email PII and MUST sanitize leading '='
  assert.equal(custExport.csv.includes('chidi@example.com'), false);
  assert.equal(custExport.csv.includes('amina@example.com'), false);
  assert.ok(custExport.csv.includes("'=cmd|calc"));
});

test('M9.3 Smart Profit Engine computes Option A recommendations, ledger actuals, and honest empty-data guidance', () => {
  const emptyProfit = buildSmartProfitEngineReport({
    orders: [],
    ledgerTransactions: [],
    catalog: CANONICAL_DEMO_PRODUCTS,
    planId: 'pro',
    storeDraft: { defaultMarkupPercent: 1, productPriceOverrides: {} },
    filters: { preset: '30d' },
  });

  // At 1% markup, all items fail Option A break-even and trigger honest warning + empty-order guidance
  assert.equal(emptyProfit.actualProfit.periodKpis.grossPaidRevenueKobo, 0);
  assert.ok(emptyProfit.priceRecommendations.some((r) => r.productId === 'prod-09'));
  assert.ok(emptyProfit.priceRecommendations.every((r) => r.underpricedAlert));
  assert.ok(emptyProfit.insights.some((i) => i.id === 'no-paid-orders-yet'));
  assert.ok(emptyProfit.insights.some((i) => i.id === 'underpriced-catalog-skus'));

  // With real ledger transactions & orders, actual ledger balance reconciles cleanly
  const ord = makeAnalyticsOrder({ orderStatus: 'completed' });
  const payTx = buildOrderPaymentLedgerTransaction({ order: ord, actorUid: 'uid-buyer-1' });
  const stlTx = buildOrderSettlementLedgerTransaction({ order: ord, actorUid: 'uid-reseller-1' });
  const liveProfit = buildSmartProfitEngineReport({
    orders: [ord],
    ledgerTransactions: [payTx, stlTx],
    catalog: CANONICAL_DEMO_PRODUCTS,
    planId: 'pro',
    storeDraft: { defaultMarkupPercent: 50, productPriceOverrides: {} },
    filters: { preset: 'all' },
  });
  assert.equal(liveProfit.actualProfit.ledgerSummary.availableBalanceKobo, 196_000);
  assert.equal(liveProfit.actualProfit.periodKpis.netProfitKobo, 196_000);
  assert.equal(liveProfit.actualProfit.reconciledFromLedger, true);
  assert.equal(liveProfit.actualProfit.reconciliation.errorCount, 0);
});

test('M9 Hardening: Smart Profit Engine invokes reconcileResellerLedger() and surfaces real discrepancies without mutating or clamping ledger', () => {
  const completedOrd = makeAnalyticsOrder({
    orderId: 'HH-ORD-REC-1',
    orderStatus: 'completed',
    totalAmountKobo: 850_000,
    totalCostKobo: 610_000,
    platformFeeKobo: 21_250,
    gatewayFeeKobo: 22_750,
    totalFeesKobo: 44_000,
    resellerEarningsKobo: 196_000,
  });
  const payTx = buildOrderPaymentLedgerTransaction({ order: completedOrd, actorUid: 'uid-buyer-1' });
  const stlTx = buildOrderSettlementLedgerTransaction({ order: completedOrd, actorUid: 'uid-reseller-1' });
  const wdTx = buildWithdrawalReserveLedgerTransaction({
    withdrawalId: 'WD-1',
    resellerId: 'uid-reseller-1',
    actorUid: 'uid-reseller-1',
    amountKobo: 100_000,
  });

  // 1. Clean settled order + matching withdrawal reservation reconciles true
  const withdrawalFixture = {
    withdrawalId: 'WD-1',
    resellerId: 'uid-reseller-1',
    grossAmountKobo: 100_000,
    feeKobo: 5_000,
    netPayoutKobo: 95_000,
    status: 'pending_review',
    reservationTransactionId: wdTx.transactionId,
  };

  const reconciledReport = buildSmartProfitEngineReport({
    resellerId: 'uid-reseller-1',
    orders: [completedOrd],
    ledgerTransactions: [payTx, stlTx, wdTx],
    withdrawals: [withdrawalFixture],
    catalog: CANONICAL_DEMO_PRODUCTS,
    planId: 'pro',
    storeDraft: { defaultMarkupPercent: 50, productPriceOverrides: {} },
    filters: { preset: 'all' },
  });
  assert.equal(reconciledReport.actualProfit.reconciledFromLedger, true);
  assert.equal(reconciledReport.actualProfit.reconciliation.errorCount, 0);
  assert.equal(reconciledReport.actualProfit.reconciliation.checkedOrderCount, 1);
  assert.equal(reconciledReport.actualProfit.reconciliation.checkedWithdrawalCount, 1);
  assert.equal(reconciledReport.actualProfit.ledgerSummary.availableBalanceKobo, 96_000);
  assert.equal(reconciledReport.actualProfit.ledgerSummary.reservedForWithdrawalKobo, 100_000);

  // 2. Missing settlement ledger tx for completed order triggers real discrepancy without falsifying balance
  const missingSettlementReport = buildSmartProfitEngineReport({
    resellerId: 'uid-reseller-1',
    orders: [completedOrd],
    ledgerTransactions: [payTx],
    withdrawals: [withdrawalFixture],
    catalog: CANONICAL_DEMO_PRODUCTS,
    planId: 'pro',
    storeDraft: { defaultMarkupPercent: 50, productPriceOverrides: {} },
    filters: { preset: 'all' },
  });
  assert.equal(missingSettlementReport.actualProfit.reconciledFromLedger, false);
  assert.ok(missingSettlementReport.actualProfit.reconciliation.errorCount >= 1);
  assert.ok(
    missingSettlementReport.actualProfit.reconciliation.discrepancies.some(
      (d) => d.severity === 'error',
    ),
  );
  assert.ok(
    missingSettlementReport.insights.some((i) => i.id === 'ledger-reconciliation-discrepancy'),
  );
  // Balance stays strictly equal to ledger state (never fabricated to 196,000)
  assert.equal(missingSettlementReport.actualProfit.ledgerSummary.availableBalanceKobo, 0);
  assert.equal(missingSettlementReport.actualProfit.ledgerSummary.pendingEarningsKobo, 196_000);
});

test('M9 Hardening: Business analytics filters trackingVisits strictly by UTC date range and isolates foreign tenant records', () => {
  const orderDec10 = makeAnalyticsOrder({
    orderId: 'HH-ORD-D10',
    resellerId: 'uid-reseller-1',
    trackingLinkId: 'trk-a1',
    trackingToken: 'tok-a1',
    createdAt: '2026-12-10T10:00:00.000Z',
  });
  const foreignOrder = makeAnalyticsOrder({
    orderId: 'HH-ORD-FOREIGN',
    resellerId: 'uid-reseller-2',
    storeId: 'uid-reseller-2',
    trackingLinkId: 'trk-b1',
    trackingToken: 'tok-b1',
    createdAt: '2026-12-10T10:00:00.000Z',
  });

  const baseInput = {
    resellerId: 'uid-reseller-1',
    orders: [orderDec10, foreignOrder],
    catalog: CANONICAL_DEMO_PRODUCTS,
    trackingLinks: [
      {
        linkId: 'trk-a1',
        resellerId: 'uid-reseller-1',
        storeSlug: 'alpha-store',
        label: 'Dec Campaign',
        campaign: 'dec_launch',
        channel: 'whatsapp' as const,
        token: 'tok-a1',
        destinationPath: '/orders?store=alpha-store&trk=tok-a1',
        active: true,
        totalVisits: 99, // all-time raw counter must NOT leak into narrow UTC window!
        uniqueVisits: 99,
        attributedOrders: 5,
        attributedRevenueKobo: 5_000_000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      {
        linkId: 'trk-b1',
        resellerId: 'uid-reseller-2',
        storeSlug: 'beta-store',
        label: 'Foreign Campaign',
        campaign: 'b_launch',
        channel: 'instagram' as const,
        token: 'tok-b1',
        destinationPath: '/orders?store=beta-store&trk=tok-b1',
        active: true,
        totalVisits: 50,
        uniqueVisits: 50,
        attributedOrders: 1,
        attributedRevenueKobo: 850_000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    trackingVisits: [
      {
        visitId: 'v-old',
        linkId: 'trk-a1',
        resellerId: 'uid-reseller-1',
        token: 'tok-a1',
        utcDate: '2026-12-01',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
      {
        visitId: 'v-window',
        linkId: 'trk-a1',
        resellerId: 'uid-reseller-1',
        token: 'tok-a1',
        utcDate: '2026-12-10',
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      {
        visitId: 'v-foreign',
        linkId: 'trk-b1',
        resellerId: 'uid-reseller-2',
        token: 'tok-b1',
        utcDate: '2026-12-10',
        createdAt: '2026-12-10T09:00:00.000Z',
      },
    ],
  };

  const windowReport = buildBusinessAnalyticsReport({
    ...baseInput,
    filters: { preset: 'custom', startDate: '2026-12-09', endDate: '2026-12-11' },
  });
  assert.equal(windowReport.kpis.paidOrdersCount, 1);
  assert.equal(windowReport.marketingAnalytics.uniqueVisits, 1);
  assert.equal(windowReport.marketingAnalytics.totalVisits, 1);
  assert.equal(windowReport.marketingAnalytics.attributedOrdersCount, 1);
  assert.equal(windowReport.marketingAnalytics.campaignBreakdown.length, 1);
  assert.equal(windowReport.marketingAnalytics.campaignBreakdown[0].uniqueVisits, 1);

  const emptyWindowReport = buildBusinessAnalyticsReport({
    ...baseInput,
    filters: { preset: 'custom', startDate: '2026-12-20', endDate: '2026-12-25' },
  });
  assert.equal(emptyWindowReport.kpis.paidOrdersCount, 0);
  assert.equal(emptyWindowReport.marketingAnalytics.uniqueVisits, 0);
  assert.equal(emptyWindowReport.marketingAnalytics.totalVisits, 0);
  assert.equal(emptyWindowReport.marketingAnalytics.attributedOrdersCount, 0);
  assert.equal(emptyWindowReport.marketingAnalytics.campaignBreakdown[0].uniqueVisits, 0);
});

test('M9 Hardening: P&L CSV export populates all daily columns, computes exact gross margin and net earnings, and blocks whitespace-prefixed formulas', () => {
  assert.equal(escapeCsvCell('  =1+1'), "'  =1+1");
  assert.equal(escapeCsvCell('\t+cmd'), "'\t+cmd");

  const ord = makeAnalyticsOrder({
    orderId: 'HH-ORD-PNL-1',
    totalAmountKobo: 1_020_000,
    totalCostKobo: 680_000,
    platformFeeKobo: 25_500,
    gatewayFeeKobo: 25_300,
    totalFeesKobo: 50_800,
    resellerEarningsKobo: 289_200,
    createdAt: '2026-12-10T10:00:00.000Z',
  });

  const report = buildBusinessAnalyticsReport({
    resellerId: 'uid-reseller-1',
    orders: [ord],
    catalog: CANONICAL_DEMO_PRODUCTS,
    filters: { preset: 'all' },
  });
  assert.equal(report.kpis.grossResellerMarginKobo, 340_000);

  const pnl = buildAnalyticsCsvExport({ reportType: 'pnl', report });
  const lines = pnl.csv.trim().split(/\r?\n/);
  assert.equal(lines.length, 3);
  assert.equal(
    lines[0],
    'Section,Date / Metric,Paid Orders,Refunded Orders,Gross Selling Revenue (NGN),Supplier Cost (NGN),Gross Reseller Margin (NGN),Platform Fee 2.5% (NGN),Est. Gateway Fee (NGN),Total Fees (NGN),Net Reseller Earnings (NGN),Net Margin (%),Metric Definition',
  );
  assert.equal(
    lines[1],
    'Daily Trend,2026-12-10,1,0,10200.00,6800.00,3400.00,255.00,253.00,508.00,2892.00,28.4,Paid non-refunded orders grouped by UTC order creation date.',
  );
  assert.equal(
    lines[2],
    'TOTAL,All Time,1,0,10200.00,6800.00,3400.00,255.00,253.00,508.00,2892.00,28.4,Matches Analytics Dashboard KPI totals. Gateway fees are sandbox estimates; refunded/failed orders excluded.',
  );
});

import { computeCustomTargetMarginScenario } from './profitEngine.ts';

test('M10.A1/A2/A3/A4/A5 Smart Profit Engine computes extra costs, target margin without market feed, 6 profitability panels, weekly/monthly trends, and provenance tags', () => {
  // Custom target margin scenario keeps marketPriceKobo strictly null
  const target = computeCustomTargetMarginScenario({
    unitCostKobo: 600_000,
    targetNetMarginPercent: 25,
    otherCostPerOrderKobo: 25_000,
    otherCostPerUnitKobo: 10_000,
  });
  assert.equal(target.marketPriceKobo, null);
  assert.equal(target.marketPriceStatus, 'not_connected');
  assert.ok(target.recommendedUnitPriceKobo > 600_000);
  assert.ok(target.simulation.adjustedNetMarginPercent >= 25);

  const ord1 = makeAnalyticsOrder({
    orderId: 'HH-ORD-M10-1',
    productId: 'prod-01',
    productName: 'Business Virtual Number',
    category: 'Virtual numbers',
    quantity: 2,
    totalAmountKobo: 1_700_000,
    totalCostKobo: 1_220_000,
    platformFeeKobo: 42_500,
    gatewayFeeKobo: 35_500,
    totalFeesKobo: 78_000,
    feeKobo: 78_000,
    grossMarginKobo: 402_000,
    resellerEarningsKobo: 402_000,
    createdAt: '2026-12-03T10:00:00.000Z',
  });
  const ord2 = makeAnalyticsOrder({
    orderId: 'HH-ORD-M10-2',
    productId: 'prod-09',
    productName: 'Call of Duty Mobile (CODM) CP Top-Up — Demo Listing',
    category: 'Gaming products',
    subscriptionEligibility: 'pro_only',
    quantity: 1,
    unitSellingPriceKobo: 720_000,
    unitCostKobo: 680_000,
    platformFeeKobo: 18_000,
    gatewayFeeKobo: 20_800,
    totalFeesKobo: 38_800,
    feeKobo: 38_800,
    totalAmountKobo: 720_000,
    totalCostKobo: 680_000,
    grossMarginKobo: 1_200,
    resellerEarningsKobo: 1_200, // weak ~0.2% margin (<12%)
    createdAt: '2026-12-10T11:00:00.000Z',
  });

  const pay1 = buildOrderPaymentLedgerTransaction({ order: ord1, actorUid: 'uid-buyer-1' });
  const stl1 = buildOrderSettlementLedgerTransaction({ order: ord1, actorUid: 'uid-reseller-1' });
  const pay2 = buildOrderPaymentLedgerTransaction({ order: ord2, actorUid: 'uid-buyer-1' });
  const stl2 = buildOrderSettlementLedgerTransaction({ order: ord2, actorUid: 'uid-reseller-1' });

  const report = buildSmartProfitEngineReport({
    resellerId: 'uid-reseller-1',
    orders: [ord1, ord2],
    ledgerTransactions: [pay1, stl1, pay2, stl2],
    referrals: [
      {
        referralId: 'ref-m10-1',
        resellerId: 'uid-reseller-1',
        orderId: 'HH-ORD-M10-1',
        referrerUid: 'uid-ref-1',
        referrerEmail: 'ref@example.com',
        referredCustomerUid: 'uid-buyer-1',
        referredCustomerEmail: 'chidi@example.com',
        referralCode: 'HHREF-M10',
        rewardAmountKobo: 30_000,
        orderEarningsKobo: 402_000,
        status: 'qualified',
        rejectionReason: '',
        createdAt: '2026-12-03T10:05:00.000Z',
      },
    ],
    catalog: CANONICAL_DEMO_PRODUCTS,
    planId: 'pro',
    storeDraft: { defaultMarkupPercent: 50, productPriceOverrides: {} },
    filters: { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-15' },
    otherCostPerOrderKobo: 10_000, // 2 paid orders -> 20,000
    otherCostPerUnitKobo: 5_000, // 3 sold units -> 15,000
    trendGranularity: 'weekly',
  });

  // Ledger net profit: 402,000 + 1,200 = 403,200
  // Custom costs: 20,000 + 15,000 = 35,000; Referral rewards: 30,000
  // Adjusted net profit: 403,200 - 35,000 - 30,000 = 338,200 (distinct from ledger balance!)
  assert.equal(report.actualProfit.periodKpis.netProfitKobo, 403_200);
  assert.equal(report.actualProfit.ledgerSummary.availableBalanceKobo, 403_200);
  assert.equal(report.actualProfit.additionalPromoOrCustomCostsKobo, 35_000);
  assert.equal(report.actualProfit.qualifiedReferralRewardsKobo, 30_000);
  assert.equal(report.actualProfit.adjustedNetProfitKobo, 338_200);
  assert.equal(report.actualProfit.reconciledFromLedger, true);

  // Market price stays null across all recommendations, each with 5 scenarios
  assert.ok(report.priceRecommendations.every((r) => r.marketPriceKobo === null));
  assert.ok(report.priceRecommendations.every((r) => r.marketPriceStatus === 'not_connected'));
  assert.ok(report.priceRecommendations.every((r) => r.scenarios.length === 5));

  // 6 profitability panels
  assert.equal(report.productProfitability.hasInsufficientData, false);
  assert.equal(report.productProfitability.highestNetProfit[0].productId, 'prod-01');
  assert.equal(report.productProfitability.highestRevenue[0].productId, 'prod-01');
  assert.equal(report.productProfitability.lowestMargin[0].productId, 'prod-09');
  assert.ok(report.productProfitability.weakOrNegativeProfitability.some((p) => p.productId === 'prod-09'));
  assert.ok(report.productProfitability.needsPriceAdjustment.some((p) => p.productId === 'prod-09'));

  // Weekly trend + period comparison + insight provenance
  assert.equal(report.trendAnalysis.granularity, 'weekly');
  assert.ok(report.trendAnalysis.series.length >= 2);
  assert.ok(report.trendAnalysis.series[0].bucketKey.includes('-W'));
  assert.equal(report.trendAnalysis.periodComparison.hasPreviousWindow, true);
  assert.ok(
    report.insights.every(
      (i) =>
        (i.sourceType === 'verified_actual' ||
          i.sourceType === 'sandbox_estimate' ||
          i.sourceType === 'rule_suggestion') &&
        i.metricBasis.length > 0,
    ),
  );
});


