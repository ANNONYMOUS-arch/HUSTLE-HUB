import type { CatalogProduct, SubscriptionEligibility } from './catalog.ts';
import { computeResellerPriceKobo } from './catalog.ts';
import {
  computeWalletSummaryFromLedger,
  reconcileResellerLedger,
  type LedgerReconciliationWithdrawalInput,
  type LedgerTransactionRecord,
  type ResellerLedgerReconciliationReport,
  type ResellerWalletSummaryKobo,
} from './ledger.ts';
import {
  deriveStoreCustomersFromOrders,
  type CustomerOverrideRecord,
  type CustomerProfileRecord,
  type ReferralRecord,
  type TrackingLinkRecord,
  type TrackingVisitRecord,
} from './marketing.ts';

export type TrackingChannel = TrackingLinkRecord['channel'];
import { getOrderFeeBreakdownKobo, type OrderRecord } from './orders.ts';
import {
  calculateSmartProfitOptionAKobo,
  DEFAULT_OPTION_A_PLATFORM_FEE_BPS,
  evaluateMultiPriceScenariosKobo,
  findBreakEvenSellingPriceKobo,
  findTargetMarginSellingPriceKobo,
  type SellingPriceScenarioPoint,
  type SmartProfitOptionAKoboResult,
} from './profitEngine.ts';
import type { StoreDraftState } from './storeWizard.ts';
import type { PlanId } from '../data/pricing.ts';

export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'this_month'
  | 'last_month'
  | 'all'
  | 'custom';

export const ANALYTICS_DATE_PRESETS: Array<{ id: AnalyticsDatePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom Range' },
];

export type AnalyticsTierFilter = 'all' | SubscriptionEligibility;

export interface ResolvedAnalyticsDateRange {
  preset: AnalyticsDatePreset;
  startIso: string;
  endIso: string;
  startMs: number | null;
  endMs: number | null;
  label: string;
}

export interface AnalyticsFilterInput {
  preset?: AnalyticsDatePreset;
  startDate?: string;
  endDate?: string;
  category?: string;
  tier?: AnalyticsTierFilter;
  now?: Date;
}

export interface AnalyticsKpisKobo {
  totalOrdersCount: number;
  paidOrdersCount: number;
  completedOrdersCount: number;
  pendingOrdersCount: number;
  failedOrdersCount: number;
  refundedOrdersCount: number;
  totalUnitsSold: number;
  grossPaidRevenueKobo: number;
  refundedRevenueKobo: number;
  supplierCostKobo: number;
  grossResellerMarginKobo: number;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
  totalFeesKobo: number;
  gatewayFeeEstimatedCount: number;
  netProfitKobo: number;
  settledNetProfitKobo: number;
  pendingSettlementProfitKobo: number;
  averageOrderValueKobo: number;
  netMarginPercent: number;
  refundRatePercent: number;
}

export interface AnalyticsTimeSeriesPoint {
  dateKey: string;
  label: string;
  revenueKobo: number;
  supplierCostKobo: number;
  grossResellerMarginKobo: number;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
  totalFeesKobo: number;
  netProfitKobo: number;
  revenueNaira: number;
  netProfitNaira: number;
  paidOrders: number;
  completedOrders: number;
  refundedOrders: number;
  failedOrders: number;
}

export interface CategoryBreakdownPoint {
  category: string;
  unitsSold: number;
  paidOrders: number;
  grossRevenueKobo: number;
  netProfitKobo: number;
  grossRevenueNaira: number;
  netProfitNaira: number;
  marginPercent: number;
}

export type ProductPerformanceTier =
  | 'Top Earner'
  | 'Solid Performer'
  | 'Low Margin'
  | 'High Refund Risk'
  | 'No Verified Sales';

export interface ProductPerformanceRow {
  productId: string;
  productName: string;
  category: string;
  subscriptionEligibility: SubscriptionEligibility;
  isDemoData: boolean;
  paidOrders: number;
  completedOrders: number;
  refundedOrders: number;
  unitsSold: number;
  refundedUnits: number;
  grossRevenueKobo: number;
  supplierCostKobo: number;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
  totalFeesKobo: number;
  netProfitKobo: number;
  marginPercent: number;
  refundRatePercent: number;
  avgSellingPriceKobo: number;
  tierLabel: ProductPerformanceTier;
}

export interface ProductMarginChartPoint {
  productId: string;
  productName: string;
  shortName: string;
  marginPercent: number;
  netProfitNaira: number;
  grossRevenueNaira: number;
  unitsSold: number;
  isDemoData: boolean;
}

export interface CustomerSplitPoint {
  segment: 'New Customers' | 'Returning Customers';
  count: number;
  revenueKobo: number;
  revenueNaira: number;
}

export interface MarketingFunnelStagePoint {
  stage: string;
  count: number;
}

export interface ChannelAnalyticsRow {
  channel: TrackingChannel;
  label: string;
  linksCount: number;
  totalVisits: number;
  uniqueVisits: number;
  attributedOrders: number;
  attributedRevenueKobo: number;
  conversionRatePercent: number;
}

export interface CampaignAnalyticsRow {
  linkId: string;
  label: string;
  campaign: string;
  channel: TrackingChannel;
  active: boolean;
  totalVisits: number;
  uniqueVisits: number;
  attributedOrders: number;
  attributedRevenueKobo: number;
  conversionRatePercent: number;
}

export interface CustomerAnalyticsSummary {
  uniqueBuyers: number;
  newBuyers: number;
  returningBuyers: number;
  repeatPurchaseRatePercent: number;
  averageSpendPerCustomerKobo: number;
  anonymizedCustomersCount: number;
  totalRefundedSpendKobo: number;
  topCustomers: Array<{
    customerKey: string;
    displayName: string;
    anonymized: boolean;
    paidOrderCount: number;
    refundedOrderCount: number;
    netSpendKobo: number;
    lastOrderAt: string;
  }>;
}

export interface MarketingAnalyticsSummary {
  activeLinksCount: number;
  totalLinksCount: number;
  totalVisits: number;
  uniqueVisits: number;
  qrVisitsCount: number;
  qrVisitsSharePercent: number;
  attributedOrdersCount: number;
  attributedPaidRevenueKobo: number;
  attributedConversionRatePercent: number;
  channelBreakdown: ChannelAnalyticsRow[];
  campaignBreakdown: CampaignAnalyticsRow[];
  referralsSummary: {
    totalReferrals: number;
    qualifiedCount: number;
    pendingCount: number;
    reversedRefundCount: number;
    rejectedAbuseCount: number;
    netQualifiedRewardsKobo: number;
    netReferredOrderEarningsKobo: number;
  };
}

export interface BusinessAnalyticsReport {
  dateRange: ResolvedAnalyticsDateRange;
  filters: {
    category: string;
    tier: AnalyticsTierFilter;
    availableCategories: string[];
  };
  kpis: AnalyticsKpisKobo;
  charts: {
    revenueVsProfitSeries: AnalyticsTimeSeriesPoint[];
    ordersAndRefundsSeries: AnalyticsTimeSeriesPoint[];
    categoryBreakdownSeries: CategoryBreakdownPoint[];
    productMarginSeries: ProductMarginChartPoint[];
    customerSplitSeries: CustomerSplitPoint[];
    marketingFunnelSeries: MarketingFunnelStagePoint[];
  };
  productPerformance: ProductPerformanceRow[];
  customerAnalytics: CustomerAnalyticsSummary;
  marketingAnalytics: MarketingAnalyticsSummary;
  feePolicyNotice: string;
}

export type SmartProfitTrendGranularity = 'daily' | 'weekly' | 'monthly';

export type SmartProfitInsightSourceType =
  | 'verified_actual'
  | 'sandbox_estimate'
  | 'rule_suggestion';

export interface SellingPriceRecommendationRow {
  productId: string;
  productName: string;
  category: string;
  subscriptionEligibility: SubscriptionEligibility;
  isDemoData: boolean;
  supplierCostKobo: number;
  currentSellingPriceKobo: number;
  breakEvenPriceKobo: number;
  recommended15PercentKobo: number;
  recommended25PercentKobo: number;
  recommended35PercentKobo: number;
  marketPriceKobo: null;
  marketPriceStatus: 'not_connected';
  marketPriceNote: string;
  scenarios: SellingPriceScenarioPoint[];
  currentEvaluation: SmartProfitOptionAKoboResult;
  underpricedAlert: boolean;
}

export interface SmartProfitInsight {
  id: string;
  severity: 'info' | 'positive' | 'warning';
  sourceType: SmartProfitInsightSourceType;
  category: 'pricing' | 'profitability' | 'retention' | 'reconciliation' | 'operations';
  metricBasis: string;
  title: string;
  detail: string;
}

export interface SmartProfitTrendPoint {
  bucketKey: string;
  label: string;
  revenueKobo: number;
  netProfitKobo: number;
  grossResellerMarginKobo: number;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
  revenueNaira: number;
  netProfitNaira: number;
  paidOrders: number;
  unitsSold: number;
  refundedOrders: number;
}

export interface SmartProfitProductDemandRow {
  productId: string;
  productName: string;
  category: string;
  unitsSold: number;
  paidOrders: number;
  revenueKobo: number;
  revenueSharePercent: number;
  isDemoData: boolean;
}

export interface SmartProfitPeriodComparison {
  hasPreviousWindow: boolean;
  previousLabel: string;
  previousRevenueKobo: number;
  currentRevenueKobo: number;
  revenueDeltaPercent: number | null;
  previousNetProfitKobo: number;
  currentNetProfitKobo: number;
  netProfitDeltaPercent: number | null;
  previousPaidOrders: number;
  currentPaidOrders: number;
}

export interface SmartProfitEngineReport {
  generatedAt: string;
  dateRange: ResolvedAnalyticsDateRange;
  actualProfit: {
    periodKpis: AnalyticsKpisKobo;
    ledgerSummary: ResellerWalletSummaryKobo;
    reconciledFromLedger: boolean;
    reconciliation: ResellerLedgerReconciliationReport;
    additionalCostSettings: {
      otherCostPerOrderKobo: number;
      otherCostPerUnitKobo: number;
    };
    additionalPromoOrCustomCostsKobo: number;
    qualifiedReferralRewardsKobo: number;
    adjustedNetProfitKobo: number;
  };
  defaultSimulation: SmartProfitOptionAKoboResult;
  priceRecommendations: SellingPriceRecommendationRow[];
  productProfitability: {
    hasInsufficientData: boolean;
    soldProductCount: number;
    highestNetProfit: ProductPerformanceRow[];
    highestRevenue: ProductPerformanceRow[];
    lowestMargin: ProductPerformanceRow[];
    highRefundRisk: ProductPerformanceRow[];
    needsPriceAdjustment: SellingPriceRecommendationRow[];
    weakOrNegativeProfitability: ProductPerformanceRow[];
  };
  trendAnalysis: {
    granularity: SmartProfitTrendGranularity;
    series: SmartProfitTrendPoint[];
    productDemand: SmartProfitProductDemandRow[];
    customerPatterns: {
      uniqueBuyers: number;
      newBuyers: number;
      returningBuyers: number;
      repeatPurchaseRatePercent: number;
      averageOrderValueKobo: number;
      averageOrdersPerBuyer: number;
      returningRevenueSharePercent: number;
    };
    periodComparison: SmartProfitPeriodComparison;
  };
  insights: SmartProfitInsight[];
  methodologyNote: string;
}

const CHANNEL_LABELS: Record<TrackingChannel, string> = {
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  qr_print: 'QR Print / Offline',
  direct: 'Direct Link',
  other: 'Other Channels',
};

function startOfUtcDayMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0);
}

function endOfUtcDayMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999);
}

function toUtcDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function formatDayShortLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function resolveAnalyticsDateRange(
  input: Pick<AnalyticsFilterInput, 'preset' | 'startDate' | 'endDate' | 'now'> = {},
): ResolvedAnalyticsDateRange {
  const now = input.now ?? new Date();
  const preset: AnalyticsDatePreset = input.preset ?? '30d';
  const todayStart = startOfUtcDayMs(now);
  const todayEnd = endOfUtcDayMs(now);
  const dayMs = 86_400_000;

  if (preset === 'all') {
    return {
      preset: 'all',
      startIso: '',
      endIso: '',
      startMs: null,
      endMs: null,
      label: 'All Time',
    };
  }

  if (preset === 'today') {
    return {
      preset,
      startIso: toUtcDateKey(todayStart),
      endIso: toUtcDateKey(todayEnd),
      startMs: todayStart,
      endMs: todayEnd,
      label: 'Today',
    };
  }

  if (preset === 'yesterday') {
    const start = todayStart - dayMs;
    const end = todayStart - 1;
    return {
      preset,
      startIso: toUtcDateKey(start),
      endIso: toUtcDateKey(end),
      startMs: start,
      endMs: end,
      label: 'Yesterday',
    };
  }

  if (preset === '7d' || preset === '30d' || preset === '90d') {
    const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
    const start = todayStart - (days - 1) * dayMs;
    return {
      preset,
      startIso: toUtcDateKey(start),
      endIso: toUtcDateKey(todayEnd),
      startMs: start,
      endMs: todayEnd,
      label: `Last ${days} Days`,
    };
  }

  if (preset === 'this_month') {
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0);
    return {
      preset,
      startIso: toUtcDateKey(start),
      endIso: toUtcDateKey(todayEnd),
      startMs: start,
      endMs: todayEnd,
      label: 'This Month',
    };
  }

  if (preset === 'last_month') {
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 0, 0, 0, 0);
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999);
    return {
      preset,
      startIso: toUtcDateKey(start),
      endIso: toUtcDateKey(end),
      startMs: start,
      endMs: end,
      label: 'Last Month',
    };
  }

  // Custom range with fallback to last 30d if dates malformed
  const parsedStart = input.startDate ? Date.parse(`${input.startDate.slice(0, 10)}T00:00:00.000Z`) : NaN;
  const parsedEnd = input.endDate ? Date.parse(`${input.endDate.slice(0, 10)}T23:59:59.999Z`) : NaN;
  if (Number.isFinite(parsedStart) && Number.isFinite(parsedEnd) && parsedStart <= parsedEnd) {
    const sKey = toUtcDateKey(parsedStart);
    const eKey = toUtcDateKey(parsedEnd);
    return {
      preset: 'custom',
      startIso: sKey,
      endIso: eKey,
      startMs: parsedStart,
      endMs: parsedEnd,
      label: `${sKey} to ${eKey}`,
    };
  }

  const fallbackStart = todayStart - 29 * dayMs;
  return {
    preset: 'custom',
    startIso: toUtcDateKey(fallbackStart),
    endIso: toUtcDateKey(todayEnd),
    startMs: fallbackStart,
    endMs: todayEnd,
    label: `${toUtcDateKey(fallbackStart)} to ${toUtcDateKey(todayEnd)}`,
  };
}

export function isPaidActiveOrder(order: Pick<OrderRecord, 'orderStatus' | 'paymentStatus'>): boolean {
  if (order.orderStatus === 'refunded' || order.paymentStatus === 'refunded') return false;
  if (order.orderStatus === 'failed' || order.paymentStatus === 'failed') return false;
  if (order.orderStatus === 'pending_payment') return false;
  return (
    order.paymentStatus === 'paid' ||
    order.orderStatus === 'paid' ||
    order.orderStatus === 'processing' ||
    order.orderStatus === 'fulfilled' ||
    order.orderStatus === 'completed' ||
    order.orderStatus === 'refund_pending'
  );
}

function getOrderTimestampMs(order: Pick<OrderRecord, 'createdAt' | 'updatedAt'>): number | null {
  const raw = order.createdAt || order.updatedAt || '';
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

export function filterOrdersForAnalytics(
  orders: OrderRecord[],
  dateRange: ResolvedAnalyticsDateRange,
  category = 'All',
  tier: AnalyticsTierFilter = 'all',
): OrderRecord[] {
  const normCategory = category.trim();
  return orders.filter((order) => {
    if (normCategory && normCategory !== 'All' && order.category !== normCategory) {
      return false;
    }
    if (tier !== 'all' && order.subscriptionEligibility !== tier) {
      return false;
    }
    if (dateRange.startMs !== null && dateRange.endMs !== null) {
      const ts = getOrderTimestampMs(order);
      if (ts === null || ts < dateRange.startMs || ts > dateRange.endMs) {
        return false;
      }
    }
    return true;
  });
}

function roundPercent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function koboToNairaRounded(kobo: number): number {
  return Math.round(kobo / 100);
}

export function computeAnalyticsKpis(orders: OrderRecord[]): AnalyticsKpisKobo {
  let paidOrdersCount = 0;
  let completedOrdersCount = 0;
  let pendingOrdersCount = 0;
  let failedOrdersCount = 0;
  let refundedOrdersCount = 0;
  let totalUnitsSold = 0;
  let grossPaidRevenueKobo = 0;
  let refundedRevenueKobo = 0;
  let supplierCostKobo = 0;
  let platformFeesKobo = 0;
  let gatewayFeesKobo = 0;
  let gatewayFeeEstimatedCount = 0;
  let netProfitKobo = 0;
  let settledNetProfitKobo = 0;
  let pendingSettlementProfitKobo = 0;

  for (const order of orders) {
    if (order.orderStatus === 'refunded' || order.paymentStatus === 'refunded') {
      refundedOrdersCount += 1;
      refundedRevenueKobo += Math.trunc(order.totalAmountKobo || 0);
      continue;
    }
    if (order.orderStatus === 'failed' || order.paymentStatus === 'failed') {
      failedOrdersCount += 1;
      continue;
    }
    if (order.orderStatus === 'pending_payment') {
      pendingOrdersCount += 1;
      continue;
    }
    if (!isPaidActiveOrder(order)) {
      continue;
    }

    const feeBreakdown = getOrderFeeBreakdownKobo(order);
    const amount = Math.trunc(order.totalAmountKobo || 0);
    const cost = Math.trunc(order.totalCostKobo || 0);
    const earnings = Math.trunc(order.resellerEarningsKobo || 0);

    paidOrdersCount += 1;
    totalUnitsSold += Math.max(0, Math.trunc(order.quantity || 0));
    grossPaidRevenueKobo += amount;
    supplierCostKobo += cost;
    platformFeesKobo += feeBreakdown.platformFeeKobo;
    gatewayFeesKobo += feeBreakdown.gatewayFeeKobo;
    if (feeBreakdown.gatewayFeeEstimated) {
      gatewayFeeEstimatedCount += 1;
    }
    netProfitKobo += earnings;

    if (order.orderStatus === 'completed') {
      completedOrdersCount += 1;
      settledNetProfitKobo += earnings;
    } else {
      pendingSettlementProfitKobo += earnings;
    }
  }

  const totalFeesKobo = platformFeesKobo + gatewayFeesKobo;
  const grossResellerMarginKobo = grossPaidRevenueKobo - supplierCostKobo;
  const averageOrderValueKobo =
    paidOrdersCount > 0 ? Math.round(grossPaidRevenueKobo / paidOrdersCount) : 0;

  return {
    totalOrdersCount: orders.length,
    paidOrdersCount,
    completedOrdersCount,
    pendingOrdersCount,
    failedOrdersCount,
    refundedOrdersCount,
    totalUnitsSold,
    grossPaidRevenueKobo,
    refundedRevenueKobo,
    supplierCostKobo,
    grossResellerMarginKobo,
    platformFeesKobo,
    gatewayFeesKobo,
    totalFeesKobo,
    gatewayFeeEstimatedCount,
    netProfitKobo,
    settledNetProfitKobo,
    pendingSettlementProfitKobo,
    averageOrderValueKobo,
    netMarginPercent: roundPercent(netProfitKobo, grossPaidRevenueKobo),
    refundRatePercent: roundPercent(refundedOrdersCount, paidOrdersCount + refundedOrdersCount),
  };
}

function createEmptyTimeSeriesPoint(dateKey: string): AnalyticsTimeSeriesPoint {
  return {
    dateKey,
    label: dateKey === 'Unknown' ? 'Unknown' : formatDayShortLabel(dateKey),
    revenueKobo: 0,
    supplierCostKobo: 0,
    grossResellerMarginKobo: 0,
    platformFeesKobo: 0,
    gatewayFeesKobo: 0,
    totalFeesKobo: 0,
    netProfitKobo: 0,
    revenueNaira: 0,
    netProfitNaira: 0,
    paidOrders: 0,
    completedOrders: 0,
    refundedOrders: 0,
    failedOrders: 0,
  };
}

function buildTimeSeriesPoints(
  orders: OrderRecord[],
  dateRange: ResolvedAnalyticsDateRange,
): AnalyticsTimeSeriesPoint[] {
  const bucketMap = new Map<string, AnalyticsTimeSeriesPoint>();

  // Seed continuous daily points for bounded short windows (<= 31 days) so charts don't collapse to 1 dot
  if (dateRange.startMs !== null && dateRange.endMs !== null) {
    const spanDays = Math.ceil((dateRange.endMs - dateRange.startMs) / 86_400_000);
    if (spanDays >= 1 && spanDays <= 35) {
      for (let t = dateRange.startMs; t <= dateRange.endMs; t += 86_400_000) {
        const key = toUtcDateKey(t);
        bucketMap.set(key, createEmptyTimeSeriesPoint(key));
      }
    }
  }

  for (const order of orders) {
    const ts = getOrderTimestampMs(order);
    const key = ts !== null ? toUtcDateKey(ts) : 'Unknown';
    const existing = bucketMap.get(key) ?? createEmptyTimeSeriesPoint(key);

    if (order.orderStatus === 'refunded' || order.paymentStatus === 'refunded') {
      existing.refundedOrders += 1;
    } else if (order.orderStatus === 'failed' || order.paymentStatus === 'failed') {
      existing.failedOrders += 1;
    } else if (isPaidActiveOrder(order)) {
      const feeBreakdown = getOrderFeeBreakdownKobo(order);
      const rev = Math.trunc(order.totalAmountKobo || 0);
      const cost = Math.trunc(order.totalCostKobo || 0);
      existing.paidOrders += 1;
      if (order.orderStatus === 'completed') {
        existing.completedOrders += 1;
      }
      existing.revenueKobo += rev;
      existing.supplierCostKobo += cost;
      existing.grossResellerMarginKobo += rev - cost;
      existing.platformFeesKobo += feeBreakdown.platformFeeKobo;
      existing.gatewayFeesKobo += feeBreakdown.gatewayFeeKobo;
      existing.totalFeesKobo += feeBreakdown.totalFeesKobo;
      existing.netProfitKobo += Math.trunc(order.resellerEarningsKobo || 0);
      existing.revenueNaira = koboToNairaRounded(existing.revenueKobo);
      existing.netProfitNaira = koboToNairaRounded(existing.netProfitKobo);
    }

    bucketMap.set(key, existing);
  }

  return Array.from(bucketMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function buildProductPerformanceRows(
  filteredOrders: OrderRecord[],
  catalog: CatalogProduct[],
  filters: { category?: string; tier?: AnalyticsTierFilter } = {},
): ProductPerformanceRow[] {
  const byId = new Map<
    string,
    {
      productId: string;
      productName: string;
      category: string;
      subscriptionEligibility: SubscriptionEligibility;
      isDemoData: boolean;
      paidOrders: number;
      completedOrders: number;
      refundedOrders: number;
      unitsSold: number;
      refundedUnits: number;
      grossRevenueKobo: number;
      supplierCostKobo: number;
      platformFeesKobo: number;
      gatewayFeesKobo: number;
      totalFeesKobo: number;
      netProfitKobo: number;
    }
  >();

  for (const prod of catalog) {
    if (prod.status !== 'active') continue;
    if (filters.category && filters.category !== 'All' && prod.category !== filters.category) continue;
    if (filters.tier && filters.tier !== 'all' && prod.subscriptionEligibility !== filters.tier) continue;
    byId.set(prod.productId, {
      productId: prod.productId,
      productName: prod.name,
      category: prod.category,
      subscriptionEligibility: prod.subscriptionEligibility,
      isDemoData: prod.isDemoData,
      paidOrders: 0,
      completedOrders: 0,
      refundedOrders: 0,
      unitsSold: 0,
      refundedUnits: 0,
      grossRevenueKobo: 0,
      supplierCostKobo: 0,
      platformFeesKobo: 0,
      gatewayFeesKobo: 0,
      totalFeesKobo: 0,
      netProfitKobo: 0,
    });
  }

  for (const order of filteredOrders) {
    const existing = byId.get(order.productId) ?? {
      productId: order.productId,
      productName: order.productName,
      category: order.category,
      subscriptionEligibility: order.subscriptionEligibility,
      isDemoData: order.isDemoOrder,
      paidOrders: 0,
      completedOrders: 0,
      refundedOrders: 0,
      unitsSold: 0,
      refundedUnits: 0,
      grossRevenueKobo: 0,
      supplierCostKobo: 0,
      platformFeesKobo: 0,
      gatewayFeesKobo: 0,
      totalFeesKobo: 0,
      netProfitKobo: 0,
    };

    if (order.orderStatus === 'refunded' || order.paymentStatus === 'refunded') {
      existing.refundedOrders += 1;
      existing.refundedUnits += Math.max(0, Math.trunc(order.quantity || 0));
    } else if (isPaidActiveOrder(order)) {
      const feeBreakdown = getOrderFeeBreakdownKobo(order);
      existing.paidOrders += 1;
      if (order.orderStatus === 'completed') existing.completedOrders += 1;
      existing.unitsSold += Math.max(0, Math.trunc(order.quantity || 0));
      existing.grossRevenueKobo += Math.trunc(order.totalAmountKobo || 0);
      existing.supplierCostKobo += Math.trunc(order.totalCostKobo || 0);
      existing.platformFeesKobo += feeBreakdown.platformFeeKobo;
      existing.gatewayFeesKobo += feeBreakdown.gatewayFeeKobo;
      existing.totalFeesKobo += feeBreakdown.totalFeesKobo;
      existing.netProfitKobo += Math.trunc(order.resellerEarningsKobo || 0);
    }

    byId.set(order.productId, existing);
  }

  const rows: ProductPerformanceRow[] = Array.from(byId.values()).map((row) => {
    const marginPercent = roundPercent(row.netProfitKobo, row.grossRevenueKobo);
    const refundRatePercent = roundPercent(row.refundedOrders, row.paidOrders + row.refundedOrders);
    const avgSellingPriceKobo =
      row.unitsSold > 0 ? Math.round(row.grossRevenueKobo / row.unitsSold) : 0;

    let tierLabel: ProductPerformanceTier = 'No Verified Sales';
    if (row.paidOrders + row.refundedOrders > 0) {
      if (refundRatePercent >= 25) {
        tierLabel = 'High Refund Risk';
      } else if (row.paidOrders === 0) {
        tierLabel = 'No Verified Sales';
      } else if (marginPercent >= 25 && row.netProfitKobo > 0) {
        tierLabel = 'Top Earner';
      } else if (marginPercent >= 12) {
        tierLabel = 'Solid Performer';
      } else {
        tierLabel = 'Low Margin';
      }
    }

    return {
      ...row,
      marginPercent,
      refundRatePercent,
      avgSellingPriceKobo,
      tierLabel,
    };
  });

  return rows.sort((a, b) => {
    if (b.netProfitKobo !== a.netProfitKobo) return b.netProfitKobo - a.netProfitKobo;
    if (b.unitsSold !== a.unitsSold) return b.unitsSold - a.unitsSold;
    return a.productName.localeCompare(b.productName);
  });
}

export function isVisitWithinUtcDateRange(
  visit: Pick<TrackingVisitRecord, 'utcDate' | 'createdAt'>,
  dateRange: ResolvedAnalyticsDateRange,
): boolean {
  if (dateRange.startMs === null || dateRange.endMs === null || !dateRange.startIso || !dateRange.endIso) {
    return true;
  }
  const visitDay =
    (typeof visit.utcDate === 'string' && visit.utcDate.length >= 10
      ? visit.utcDate.slice(0, 10)
      : '') ||
    (typeof visit.createdAt === 'string' && visit.createdAt.length >= 10
      ? visit.createdAt.slice(0, 10)
      : '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDay)) {
    return false;
  }
  return visitDay >= dateRange.startIso && visitDay <= dateRange.endIso;
}

export function buildBusinessAnalyticsReport(params: {
  resellerId?: string;
  orders: OrderRecord[];
  catalog: CatalogProduct[];
  trackingLinks?: TrackingLinkRecord[];
  trackingVisits?: TrackingVisitRecord[];
  referrals?: ReferralRecord[];
  customerOverrides?: CustomerOverrideRecord[];
  filters?: AnalyticsFilterInput;
}): BusinessAnalyticsReport {
  const filters = params.filters ?? {};
  const dateRange = resolveAnalyticsDateRange(filters);
  const selectedCategory = filters.category?.trim() || 'All';
  const selectedTier: AnalyticsTierFilter = filters.tier ?? 'all';
  const effectiveResellerId =
    params.resellerId ||
    params.orders[0]?.resellerId ||
    params.trackingLinks?.[0]?.resellerId ||
    params.trackingVisits?.[0]?.resellerId ||
    params.customerOverrides?.[0]?.resellerId ||
    '';

  const scopedOrders = effectiveResellerId
    ? params.orders.filter((o) => o.resellerId === effectiveResellerId)
    : params.orders;
  const scopedLinks = effectiveResellerId
    ? (params.trackingLinks ?? []).filter((l) => l.resellerId === effectiveResellerId)
    : (params.trackingLinks ?? []);
  const scopedReferrals = effectiveResellerId
    ? (params.referrals ?? []).filter((r) => r.resellerId === effectiveResellerId)
    : (params.referrals ?? []);
  const scopedCustomerOverrides = effectiveResellerId
    ? (params.customerOverrides ?? []).filter((c) => c.resellerId === effectiveResellerId)
    : (params.customerOverrides ?? []);

  const availableCategories = Array.from(
    new Set([
      ...params.catalog.filter((c) => c.status === 'active').map((c) => c.category),
      ...scopedOrders.map((o) => o.category).filter(Boolean),
    ]),
  ).sort();

  const filteredOrders = filterOrdersForAnalytics(
    scopedOrders,
    dateRange,
    selectedCategory,
    selectedTier,
  );
  const kpis = computeAnalyticsKpis(filteredOrders);
  const timeSeries = buildTimeSeriesPoints(filteredOrders, dateRange);

  // Category breakdown
  const catMap = new Map<
    string,
    { category: string; unitsSold: number; paidOrders: number; grossRevenueKobo: number; netProfitKobo: number }
  >();
  for (const ord of filteredOrders) {
    if (!isPaidActiveOrder(ord)) continue;
    const prev = catMap.get(ord.category) ?? {
      category: ord.category,
      unitsSold: 0,
      paidOrders: 0,
      grossRevenueKobo: 0,
      netProfitKobo: 0,
    };
    prev.unitsSold += Math.max(0, Math.trunc(ord.quantity || 0));
    prev.paidOrders += 1;
    prev.grossRevenueKobo += Math.trunc(ord.totalAmountKobo || 0);
    prev.netProfitKobo += Math.trunc(ord.resellerEarningsKobo || 0);
    catMap.set(ord.category, prev);
  }
  const categoryBreakdownSeries: CategoryBreakdownPoint[] = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      grossRevenueNaira: koboToNairaRounded(c.grossRevenueKobo),
      netProfitNaira: koboToNairaRounded(c.netProfitKobo),
      marginPercent: roundPercent(c.netProfitKobo, c.grossRevenueKobo),
    }))
    .sort((a, b) => b.grossRevenueKobo - a.grossRevenueKobo);

  const productPerformance = buildProductPerformanceRows(filteredOrders, params.catalog, {
    category: selectedCategory,
    tier: selectedTier,
  });

  const productMarginSeries: ProductMarginChartPoint[] = productPerformance
    .filter((p) => p.paidOrders > 0)
    .slice(0, 8)
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      shortName: p.productName.length > 18 ? `${p.productName.slice(0, 16)}…` : p.productName,
      marginPercent: p.marginPercent,
      netProfitNaira: koboToNairaRounded(p.netProfitKobo),
      grossRevenueNaira: koboToNairaRounded(p.grossRevenueKobo),
      unitsSold: p.unitsSold,
      isDemoData: p.isDemoData,
    }));

  // M9.4 Customer Analytics connected to M8 CRM overrides (anonymization-safe)
  const derivedCustomers: CustomerProfileRecord[] = effectiveResellerId
    ? deriveStoreCustomersFromOrders(
        effectiveResellerId,
        filteredOrders,
        scopedCustomerOverrides,
      )
    : [];
  // Count lifetime orders per customerUid across ALL store orders to classify New vs Returning accurately
  const lifetimePaidByUid = new Map<string, number>();
  for (const ord of scopedOrders) {
    if (!isPaidActiveOrder(ord)) continue;
    lifetimePaidByUid.set(ord.customerUid, (lifetimePaidByUid.get(ord.customerUid) ?? 0) + 1);
  }

  let newBuyers = 0;
  let returningBuyers = 0;
  let newRevenueKobo = 0;
  let returningRevenueKobo = 0;
  let totalCustomerNetSpendKobo = 0;
  let totalCustomerRefundedKobo = 0;
  let anonymizedCustomersCount = 0;

  for (const cust of derivedCustomers) {
    const isAnon = cust.status === 'anonymized';
    if (isAnon) anonymizedCustomersCount += 1;
    totalCustomerNetSpendKobo += cust.totalSpendKobo;
    if (cust.paidOrderCount <= 0) continue;
    const totalLifetimeOrders = lifetimePaidByUid.get(cust.customerUid) ?? cust.paidOrderCount;
    if (totalLifetimeOrders > 1 || cust.paidOrderCount > 1) {
      returningBuyers += 1;
      returningRevenueKobo += cust.totalSpendKobo;
    } else {
      newBuyers += 1;
      newRevenueKobo += cust.totalSpendKobo;
    }
  }
  for (const ord of filteredOrders) {
    if (ord.orderStatus === 'refunded' || ord.paymentStatus === 'refunded') {
      totalCustomerRefundedKobo += Math.trunc(ord.totalAmountKobo || 0);
    }
  }
  const uniqueBuyers = newBuyers + returningBuyers;

  const customerSplitSeries: CustomerSplitPoint[] = [
    {
      segment: 'New Customers',
      count: newBuyers,
      revenueKobo: newRevenueKobo,
      revenueNaira: koboToNairaRounded(newRevenueKobo),
    },
    {
      segment: 'Returning Customers',
      count: returningBuyers,
      revenueKobo: returningRevenueKobo,
      revenueNaira: koboToNairaRounded(returningRevenueKobo),
    },
  ];

  const customerAnalytics: CustomerAnalyticsSummary = {
    uniqueBuyers,
    newBuyers,
    returningBuyers,
    repeatPurchaseRatePercent: roundPercent(returningBuyers, uniqueBuyers),
    averageSpendPerCustomerKobo:
      uniqueBuyers > 0 ? Math.round(totalCustomerNetSpendKobo / uniqueBuyers) : 0,
    anonymizedCustomersCount,
    totalRefundedSpendKobo: totalCustomerRefundedKobo,
    topCustomers: derivedCustomers
      .filter((c) => c.paidOrderCount > 0 || c.refundedOrderCount > 0)
      .slice(0, 12)
      .map((c) => ({
        customerKey: c.customerKey,
        displayName: c.status === 'anonymized' ? 'Anonymized Customer' : c.customerName,
        anonymized: c.status === 'anonymized',
        paidOrderCount: c.paidOrderCount,
        refundedOrderCount: c.refundedOrderCount,
        netSpendKobo: c.totalSpendKobo,
        lastOrderAt: c.lastOrderDate,
      })),
  };

  // M9.5 Marketing Analytics connected to M8 Tracking Links, Tracking Visits (UTC date-filtered), & Referrals
  const links = scopedLinks;
  const hasVisitRecords = params.trackingVisits !== undefined;
  const scopedVisits = hasVisitRecords
    ? (params.trackingVisits ?? []).filter(
        (v) =>
          (!effectiveResellerId || v.resellerId === effectiveResellerId) &&
          isVisitWithinUtcDateRange(v, dateRange),
      )
    : [];
  const visitsCountByLinkId = new Map<string, number>();
  for (const visit of scopedVisits) {
    visitsCountByLinkId.set(visit.linkId, (visitsCountByLinkId.get(visit.linkId) ?? 0) + 1);
  }

  const paidOrdersByLinkId = new Map<string, { count: number; revenueKobo: number }>();
  let attributedOrdersCount = 0;
  let attributedPaidRevenueKobo = 0;

  for (const ord of filteredOrders) {
    if (!ord.trackingLinkId || !isPaidActiveOrder(ord)) continue;
    attributedOrdersCount += 1;
    attributedPaidRevenueKobo += Math.trunc(ord.totalAmountKobo || 0);
    const prev = paidOrdersByLinkId.get(ord.trackingLinkId) ?? { count: 0, revenueKobo: 0 };
    prev.count += 1;
    prev.revenueKobo += Math.trunc(ord.totalAmountKobo || 0);
    paidOrdersByLinkId.set(ord.trackingLinkId, prev);
  }

  let totalVisits = 0;
  let uniqueVisits = 0;
  let qrVisitsCount = 0;
  const channelMap = new Map<TrackingChannel, ChannelAnalyticsRow>();

  const isBoundedDateRange = dateRange.startMs !== null && dateRange.endMs !== null;

  const campaignBreakdown: CampaignAnalyticsRow[] = links.map((link) => {
    const paidStats = paidOrdersByLinkId.get(link.linkId) ?? { count: 0, revenueKobo: 0 };
    const linkCreatedMs = link.createdAt ? Date.parse(link.createdAt) : NaN;
    const linkCreatedAfterWindow =
      isBoundedDateRange &&
      Number.isFinite(linkCreatedMs) &&
      dateRange.endMs !== null &&
      linkCreatedMs > dateRange.endMs;

    let linkUnique = 0;
    let linkVisits = 0;
    if (hasVisitRecords) {
      const filteredUniqueVisits = visitsCountByLinkId.get(link.linkId) ?? 0;
      if (isBoundedDateRange) {
        linkUnique = filteredUniqueVisits;
        linkVisits = filteredUniqueVisits;
      } else {
        linkUnique = Math.max(filteredUniqueVisits, Math.max(0, Math.trunc(link.uniqueVisits || 0)));
        linkVisits = Math.max(linkUnique, Math.max(0, Math.trunc(link.totalVisits || 0)));
      }
    } else if (!linkCreatedAfterWindow) {
      linkVisits = Math.max(0, Math.trunc(link.totalVisits || 0));
      linkUnique = Math.max(0, Math.trunc(link.uniqueVisits || 0));
    }

    totalVisits += linkVisits;
    uniqueVisits += linkUnique;
    if (link.channel === 'qr_print') {
      qrVisitsCount += linkVisits;
    }

    const ch = channelMap.get(link.channel) ?? {
      channel: link.channel,
      label: CHANNEL_LABELS[link.channel] || link.channel,
      linksCount: 0,
      totalVisits: 0,
      uniqueVisits: 0,
      attributedOrders: 0,
      attributedRevenueKobo: 0,
      conversionRatePercent: 0,
    };
    ch.linksCount += 1;
    ch.totalVisits += linkVisits;
    ch.uniqueVisits += linkUnique;
    ch.attributedOrders += paidStats.count;
    ch.attributedRevenueKobo += paidStats.revenueKobo;
    ch.conversionRatePercent = roundPercent(ch.attributedOrders, ch.uniqueVisits);
    channelMap.set(link.channel, ch);

    return {
      linkId: link.linkId,
      label: link.label,
      campaign: link.campaign,
      channel: link.channel,
      active: link.active,
      totalVisits: linkVisits,
      uniqueVisits: linkUnique,
      attributedOrders: paidStats.count,
      attributedRevenueKobo: paidStats.revenueKobo,
      conversionRatePercent: roundPercent(paidStats.count, linkUnique),
    };
  });

  campaignBreakdown.sort((a, b) => {
    if (b.attributedRevenueKobo !== a.attributedRevenueKobo) {
      return b.attributedRevenueKobo - a.attributedRevenueKobo;
    }
    return b.uniqueVisits - a.uniqueVisits;
  });

  const channelBreakdown = Array.from(channelMap.values()).sort(
    (a, b) => b.attributedRevenueKobo - a.attributedRevenueKobo || b.uniqueVisits - a.uniqueVisits,
  );

  // Referrals filtered by dateRange (and matching filtered order IDs if category/tier active)
  const filteredOrderIdSet = new Set(filteredOrders.map((o) => o.orderId));
  const relevantReferrals = scopedReferrals.filter((ref) => {
    if ((selectedCategory !== 'All' || selectedTier !== 'all') && !filteredOrderIdSet.has(ref.orderId)) {
      return false;
    }
    if (dateRange.startMs !== null && dateRange.endMs !== null && ref.createdAt) {
      const ts = Date.parse(ref.createdAt);
      if (Number.isFinite(ts) && (ts < dateRange.startMs || ts > dateRange.endMs)) {
        return false;
      }
    }
    return true;
  });

  let qualifiedCount = 0;
  let pendingCount = 0;
  let reversedRefundCount = 0;
  let rejectedAbuseCount = 0;
  let netQualifiedRewardsKobo = 0;
  let netReferredOrderEarningsKobo = 0;

  for (const ref of relevantReferrals) {
    if (ref.status === 'qualified') {
      qualifiedCount += 1;
      netQualifiedRewardsKobo += Math.trunc(ref.rewardAmountKobo || 0);
      netReferredOrderEarningsKobo += Math.trunc(ref.orderEarningsKobo || 0);
    } else if (ref.status === 'pending_order') {
      pendingCount += 1;
    } else if (ref.status === 'reversed_refund') {
      reversedRefundCount += 1;
    } else if (ref.status === 'rejected_abuse') {
      rejectedAbuseCount += 1;
    }
  }

  const marketingAnalytics: MarketingAnalyticsSummary = {
    activeLinksCount: links.filter((l) => l.active).length,
    totalLinksCount: links.length,
    totalVisits,
    uniqueVisits,
    qrVisitsCount,
    qrVisitsSharePercent: roundPercent(qrVisitsCount, totalVisits),
    attributedOrdersCount,
    attributedPaidRevenueKobo,
    attributedConversionRatePercent: roundPercent(attributedOrdersCount, uniqueVisits),
    channelBreakdown,
    campaignBreakdown,
    referralsSummary: {
      totalReferrals: relevantReferrals.length,
      qualifiedCount,
      pendingCount,
      reversedRefundCount,
      rejectedAbuseCount,
      netQualifiedRewardsKobo,
      netReferredOrderEarningsKobo,
    },
  };

  const marketingFunnelSeries: MarketingFunnelStagePoint[] = [
    { stage: 'Total Visits', count: totalVisits },
    { stage: 'Unique Visits', count: uniqueVisits },
    { stage: 'Attributed Orders', count: attributedOrdersCount },
    { stage: 'Qualified Referrals', count: qualifiedCount },
  ];

  return {
    dateRange,
    filters: {
      category: selectedCategory,
      tier: selectedTier,
      availableCategories,
    },
    kpis,
    charts: {
      revenueVsProfitSeries: timeSeries,
      ordersAndRefundsSeries: timeSeries,
      categoryBreakdownSeries,
      productMarginSeries,
      customerSplitSeries,
      marketingFunnelSeries,
    },
    productPerformance,
    customerAnalytics,
    marketingAnalytics,
    feePolicyNotice:
      'Option A Fee Policy: HUSTLE HUB platform fee (2.5%) and estimated Paystack gateway fee (1.5% + ₦100, waived < ₦2,500, capped at ₦2,000 in sandbox) are deducted from reseller margin with zero customer surcharge. Historical pre-Option-A orders preserve their original frozen snapshot.',
  };
}

function toIsoWeekBucket(dateKey: string): { bucketKey: string; label: string } {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return { bucketKey: dateKey, label: dateKey };
  const utc = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  if (!Number.isFinite(utc.getTime())) return { bucketKey: dateKey, label: dateKey };
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  const weekStr = String(weekNo).padStart(2, '0');
  const key = `${utc.getUTCFullYear()}-W${weekStr}`;
  return { bucketKey: key, label: `W${weekStr} ${utc.getUTCFullYear()}` };
}

function toMonthBucket(dateKey: string): { bucketKey: string; label: string } {
  if (!/^\d{4}-\d{2}/.test(dateKey)) return { bucketKey: dateKey, label: dateKey };
  const monthKey = dateKey.slice(0, 7);
  const [yr, mo] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(yr), Number(mo) - 1, 1));
  const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return { bucketKey: monthKey, label };
}

function buildSmartProfitTrendSeries(
  orders: OrderRecord[],
  dateRange: ResolvedAnalyticsDateRange,
  granularity: SmartProfitTrendGranularity,
): SmartProfitTrendPoint[] {
  const dailyPoints = buildTimeSeriesPoints(orders, dateRange);
  const dailyUnitsByDate = new Map<string, number>();
  for (const ord of orders) {
    if (!isPaidActiveOrder(ord)) continue;
    const ts = getOrderTimestampMs(ord);
    const key = ts !== null ? toUtcDateKey(ts) : 'Unknown';
    dailyUnitsByDate.set(
      key,
      (dailyUnitsByDate.get(key) ?? 0) + Math.max(0, Math.trunc(ord.quantity || 0)),
    );
  }

  if (granularity === 'daily') {
    return dailyPoints.map((pt) => ({
      bucketKey: pt.dateKey,
      label: pt.label,
      revenueKobo: pt.revenueKobo,
      netProfitKobo: pt.netProfitKobo,
      grossResellerMarginKobo: pt.grossResellerMarginKobo,
      platformFeesKobo: pt.platformFeesKobo,
      gatewayFeesKobo: pt.gatewayFeesKobo,
      revenueNaira: pt.revenueNaira,
      netProfitNaira: pt.netProfitNaira,
      paidOrders: pt.paidOrders,
      unitsSold: dailyUnitsByDate.get(pt.dateKey) ?? 0,
      refundedOrders: pt.refundedOrders,
    }));
  }

  const agg = new Map<string, SmartProfitTrendPoint>();
  for (const pt of dailyPoints) {
    const resolved =
      pt.dateKey === 'Unknown'
        ? { bucketKey: 'Unknown', label: 'Unknown' }
        : granularity === 'weekly'
          ? toIsoWeekBucket(pt.dateKey)
          : toMonthBucket(pt.dateKey);
    const prev = agg.get(resolved.bucketKey) ?? {
      bucketKey: resolved.bucketKey,
      label: resolved.label,
      revenueKobo: 0,
      netProfitKobo: 0,
      grossResellerMarginKobo: 0,
      platformFeesKobo: 0,
      gatewayFeesKobo: 0,
      revenueNaira: 0,
      netProfitNaira: 0,
      paidOrders: 0,
      unitsSold: 0,
      refundedOrders: 0,
    };
    prev.revenueKobo += pt.revenueKobo;
    prev.netProfitKobo += pt.netProfitKobo;
    prev.grossResellerMarginKobo += pt.grossResellerMarginKobo;
    prev.platformFeesKobo += pt.platformFeesKobo;
    prev.gatewayFeesKobo += pt.gatewayFeesKobo;
    prev.paidOrders += pt.paidOrders;
    prev.unitsSold += dailyUnitsByDate.get(pt.dateKey) ?? 0;
    prev.refundedOrders += pt.refundedOrders;
    prev.revenueNaira = koboToNairaRounded(prev.revenueKobo);
    prev.netProfitNaira = koboToNairaRounded(prev.netProfitKobo);
    agg.set(resolved.bucketKey, prev);
  }

  return Array.from(agg.values()).sort((a, b) => a.bucketKey.localeCompare(b.bucketKey));
}

function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function buildSmartProfitEngineReport(params: {
  resellerId?: string;
  orders: OrderRecord[];
  ledgerTransactions: LedgerTransactionRecord[];
  withdrawals?: LedgerReconciliationWithdrawalInput[];
  referrals?: ReferralRecord[];
  customerOverrides?: CustomerOverrideRecord[];
  catalog: CatalogProduct[];
  planId: PlanId;
  storeDraft?: Pick<StoreDraftState, 'defaultMarkupPercent' | 'productPriceOverrides'> | null;
  filters?: AnalyticsFilterInput;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
  trendGranularity?: SmartProfitTrendGranularity;
}): SmartProfitEngineReport {
  const withdrawals = params.withdrawals ?? [];
  const otherCostPerOrderKobo = Math.max(0, Math.trunc(params.otherCostPerOrderKobo ?? 0));
  const otherCostPerUnitKobo = Math.max(0, Math.trunc(params.otherCostPerUnitKobo ?? 0));
  const trendGranularity: SmartProfitTrendGranularity = params.trendGranularity ?? 'daily';

  const effectiveResellerId =
    params.resellerId ||
    params.orders[0]?.resellerId ||
    params.ledgerTransactions[0]?.resellerId ||
    withdrawals[0]?.resellerId ||
    '';

  const scopedOrders = effectiveResellerId
    ? params.orders.filter((o) => o.resellerId === effectiveResellerId)
    : params.orders;
  const scopedLedgerTxs = effectiveResellerId
    ? params.ledgerTransactions.filter((t) => t.resellerId === effectiveResellerId)
    : params.ledgerTransactions;
  const scopedWithdrawals = effectiveResellerId
    ? withdrawals.filter((w) => w.resellerId === effectiveResellerId)
    : withdrawals;
  const scopedReferrals = effectiveResellerId
    ? (params.referrals ?? []).filter((r) => r.resellerId === effectiveResellerId)
    : (params.referrals ?? []);
  const scopedCustomerOverrides = effectiveResellerId
    ? (params.customerOverrides ?? []).filter((c) => c.resellerId === effectiveResellerId)
    : (params.customerOverrides ?? []);

  const analytics = buildBusinessAnalyticsReport({
    resellerId: effectiveResellerId || undefined,
    orders: scopedOrders,
    catalog: params.catalog,
    referrals: scopedReferrals,
    customerOverrides: scopedCustomerOverrides,
    filters: params.filters,
  });
  const ledgerSummary = computeWalletSummaryFromLedger(scopedLedgerTxs);
  const reconciliation = reconcileResellerLedger({
    resellerId: effectiveResellerId,
    orders: scopedOrders,
    transactions: scopedLedgerTxs,
    withdrawals: scopedWithdrawals,
  });

  // Distinct M10 A1 calculations: never double-count platformFee, gatewayFee, or supplierCost
  const additionalPromoOrCustomCostsKobo =
    otherCostPerOrderKobo * analytics.kpis.paidOrdersCount +
    otherCostPerUnitKobo * analytics.kpis.totalUnitsSold;
  const qualifiedReferralRewardsKobo =
    analytics.marketingAnalytics.referralsSummary.netQualifiedRewardsKobo;
  const adjustedNetProfitKobo =
    analytics.kpis.netProfitKobo -
    additionalPromoOrCustomCostsKobo -
    qualifiedReferralRewardsKobo;

  const markupPercent = params.storeDraft?.defaultMarkupPercent ?? 50;
  const overrides = params.storeDraft?.productPriceOverrides ?? {};

  const eligibleProducts = params.catalog.filter(
    (p) =>
      p.status === 'active' &&
      (params.planId === 'pro' || p.subscriptionEligibility === 'starter_and_pro'),
  );

  const priceRecommendations: SellingPriceRecommendationRow[] = eligibleProducts.map((prod) => {
    const currentSellingPriceKobo = computeResellerPriceKobo({
      supplierCostKobo: prod.supplierCostKobo,
      markupPercent,
      planId: params.planId,
      overrideNaira: overrides[prod.productId],
    });
    const bps = prod.platformFeeRateBps || DEFAULT_OPTION_A_PLATFORM_FEE_BPS;
    const breakEvenPriceKobo = findBreakEvenSellingPriceKobo({
      unitCostKobo: prod.supplierCostKobo,
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
    });
    const recommended15PercentKobo = findTargetMarginSellingPriceKobo({
      unitCostKobo: prod.supplierCostKobo,
      targetNetMarginPercent: 15,
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo,
      otherCostPerUnitKobo,
    });
    const recommended25PercentKobo = findTargetMarginSellingPriceKobo({
      unitCostKobo: prod.supplierCostKobo,
      targetNetMarginPercent: 25,
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo,
      otherCostPerUnitKobo,
    });
    const recommended35PercentKobo = findTargetMarginSellingPriceKobo({
      unitCostKobo: prod.supplierCostKobo,
      targetNetMarginPercent: 35,
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo,
      otherCostPerUnitKobo,
    });
    const currentEvaluation = calculateSmartProfitOptionAKobo({
      unitCostKobo: prod.supplierCostKobo,
      unitSellingPriceKobo: currentSellingPriceKobo,
      monthlyUnits: 20,
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo,
      otherCostPerUnitKobo,
    });

    const scenarios = evaluateMultiPriceScenariosKobo({
      unitCostKobo: prod.supplierCostKobo,
      candidatePrices: [
        { label: 'Option A Break-Even', targetMarginPercent: 0, unitSellingPriceKobo: breakEvenPriceKobo },
        { label: 'Current Store Price', targetMarginPercent: null, unitSellingPriceKobo: currentSellingPriceKobo },
        { label: '15% Net Target', targetMarginPercent: 15, unitSellingPriceKobo: recommended15PercentKobo },
        { label: '25% Net Target', targetMarginPercent: 25, unitSellingPriceKobo: recommended25PercentKobo },
        { label: '35% Net Target', targetMarginPercent: 35, unitSellingPriceKobo: recommended35PercentKobo },
      ],
      unitsPerOrder: 1,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo,
      otherCostPerUnitKobo,
    });

    return {
      productId: prod.productId,
      productName: prod.name,
      category: prod.category,
      subscriptionEligibility: prod.subscriptionEligibility,
      isDemoData: prod.isDemoData,
      supplierCostKobo: prod.supplierCostKobo,
      currentSellingPriceKobo,
      breakEvenPriceKobo,
      recommended15PercentKobo,
      recommended25PercentKobo,
      recommended35PercentKobo,
      marketPriceKobo: null,
      marketPriceStatus: 'not_connected',
      marketPriceNote:
        'Verified market price unavailable: no external market-price feed is connected.',
      scenarios,
      currentEvaluation,
      underpricedAlert: !currentEvaluation.isViable || currentSellingPriceKobo < breakEvenPriceKobo,
    };
  });

  // A3. Product Profitability Rankings from actual persisted order performance
  const soldProducts = analytics.productPerformance.filter((p) => p.paidOrders > 0);
  const highestNetProfit = [...soldProducts]
    .sort((a, b) => b.netProfitKobo - a.netProfitKobo || b.grossRevenueKobo - a.grossRevenueKobo)
    .slice(0, 6);
  const highestRevenue = [...soldProducts]
    .sort((a, b) => b.grossRevenueKobo - a.grossRevenueKobo || b.unitsSold - a.unitsSold)
    .slice(0, 6);
  const lowestMargin = [...soldProducts]
    .sort((a, b) => a.marginPercent - b.marginPercent || a.netProfitKobo - b.netProfitKobo)
    .slice(0, 6);
  const highRefundRisk = analytics.productPerformance
    .filter((p) => p.refundedOrders > 0 && p.refundRatePercent >= 10)
    .sort((a, b) => b.refundRatePercent - a.refundRatePercent || b.refundedOrders - a.refundedOrders)
    .slice(0, 6);
  const weakOrNegativeProfitability = soldProducts
    .filter((p) => p.netProfitKobo <= 0 || p.marginPercent < 12)
    .sort((a, b) => a.marginPercent - b.marginPercent || a.netProfitKobo - b.netProfitKobo)
    .slice(0, 6);
  const lowMarginProductIds = new Set(weakOrNegativeProfitability.map((p) => p.productId));
  const needsPriceAdjustment = priceRecommendations.filter(
    (r) =>
      r.underpricedAlert ||
      r.currentEvaluation.netMarginPercent < 12 ||
      lowMarginProductIds.has(r.productId),
  );

  // A4. Trend Series, Product Demand & Customer Purchasing Patterns
  const selectedCategory = params.filters?.category?.trim() || 'All';
  const selectedTier: AnalyticsTierFilter = params.filters?.tier ?? 'all';
  const filteredOrders = filterOrdersForAnalytics(
    scopedOrders,
    analytics.dateRange,
    selectedCategory,
    selectedTier,
  );
  const trendSeries = buildSmartProfitTrendSeries(
    filteredOrders,
    analytics.dateRange,
    trendGranularity,
  );

  const productDemand: SmartProfitProductDemandRow[] = [...soldProducts]
    .sort((a, b) => b.unitsSold - a.unitsSold || b.grossRevenueKobo - a.grossRevenueKobo)
    .slice(0, 8)
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      category: p.category,
      unitsSold: p.unitsSold,
      paidOrders: p.paidOrders,
      revenueKobo: p.grossRevenueKobo,
      revenueSharePercent: roundPercent(p.grossRevenueKobo, analytics.kpis.grossPaidRevenueKobo),
      isDemoData: p.isDemoData,
    }));

  const returningPoint = analytics.charts.customerSplitSeries.find(
    (c) => c.segment === 'Returning Customers',
  );
  const returningRevenueKobo = returningPoint?.revenueKobo ?? 0;
  const customerPatterns = {
    uniqueBuyers: analytics.customerAnalytics.uniqueBuyers,
    newBuyers: analytics.customerAnalytics.newBuyers,
    returningBuyers: analytics.customerAnalytics.returningBuyers,
    repeatPurchaseRatePercent: analytics.customerAnalytics.repeatPurchaseRatePercent,
    averageOrderValueKobo: analytics.kpis.averageOrderValueKobo,
    averageOrdersPerBuyer:
      analytics.customerAnalytics.uniqueBuyers > 0
        ? Math.round((analytics.kpis.paidOrdersCount / analytics.customerAnalytics.uniqueBuyers) * 10) / 10
        : 0,
    returningRevenueSharePercent: roundPercent(
      returningRevenueKobo,
      analytics.kpis.grossPaidRevenueKobo,
    ),
  };

  // Period-over-period comparison (for bounded date windows)
  let periodComparison: SmartProfitPeriodComparison = {
    hasPreviousWindow: false,
    previousLabel: 'No prior comparison (All Time selected)',
    previousRevenueKobo: 0,
    currentRevenueKobo: analytics.kpis.grossPaidRevenueKobo,
    revenueDeltaPercent: null,
    previousNetProfitKobo: 0,
    currentNetProfitKobo: analytics.kpis.netProfitKobo,
    netProfitDeltaPercent: null,
    previousPaidOrders: 0,
    currentPaidOrders: analytics.kpis.paidOrdersCount,
  };
  if (analytics.dateRange.startMs !== null && analytics.dateRange.endMs !== null) {
    const spanMs = Math.max(86_400_000, analytics.dateRange.endMs - analytics.dateRange.startMs + 1);
    const prevEndMs = analytics.dateRange.startMs - 1;
    const prevStartMs = prevEndMs - spanMs + 1;
    const prevRange: ResolvedAnalyticsDateRange = {
      preset: 'custom',
      startIso: toUtcDateKey(prevStartMs),
      endIso: toUtcDateKey(prevEndMs),
      startMs: prevStartMs,
      endMs: prevEndMs,
      label: `${toUtcDateKey(prevStartMs)} to ${toUtcDateKey(prevEndMs)}`,
    };
    const prevFilteredOrders = filterOrdersForAnalytics(
      scopedOrders,
      prevRange,
      selectedCategory,
      selectedTier,
    );
    const prevKpis = computeAnalyticsKpis(prevFilteredOrders);
    periodComparison = {
      hasPreviousWindow: true,
      previousLabel: prevRange.label,
      previousRevenueKobo: prevKpis.grossPaidRevenueKobo,
      currentRevenueKobo: analytics.kpis.grossPaidRevenueKobo,
      revenueDeltaPercent: computeDeltaPercent(
        analytics.kpis.grossPaidRevenueKobo,
        prevKpis.grossPaidRevenueKobo,
      ),
      previousNetProfitKobo: prevKpis.netProfitKobo,
      currentNetProfitKobo: analytics.kpis.netProfitKobo,
      netProfitDeltaPercent: computeDeltaPercent(
        analytics.kpis.netProfitKobo,
        prevKpis.netProfitKobo,
      ),
      previousPaidOrders: prevKpis.paidOrdersCount,
      currentPaidOrders: analytics.kpis.paidOrdersCount,
    };
  }

  // A5. Deterministic insights with explicit provenance tags (verified_actual | sandbox_estimate | rule_suggestion)
  const insights: SmartProfitInsight[] = [];
  if (!reconciliation.reconciled) {
    const firstErr = reconciliation.discrepancies.find((d) => d.severity === 'error');
    insights.push({
      id: 'ledger-reconciliation-discrepancy',
      severity: 'warning',
      sourceType: 'verified_actual',
      category: 'reconciliation',
      metricBasis: `${reconciliation.errorCount} ledger mismatch error(s)`,
      title: `Ledger reconciliation detected ${reconciliation.errorCount} discrepancy error(s)`,
      detail:
        firstErr?.message ??
        'Double-entry ledger verification found a mismatch between order snapshots, withdrawals, and ledger entries.',
    });
  }

  const underpriced = priceRecommendations.filter((r) => r.underpricedAlert);
  if (underpriced.length > 0) {
    insights.push({
      id: 'underpriced-catalog-skus',
      severity: 'warning',
      sourceType: 'rule_suggestion',
      category: 'pricing',
      metricBasis: `${underpriced.length} SKU(s) below Option A break-even`,
      title: `${underpriced.length} catalog item(s) fail Option A break-even at current pricing`,
      detail: `${underpriced.map((u) => u.productName).slice(0, 3).join(', ')} will be blocked at checkout (422 INSUFFICIENT_SELLING_MARGIN) until markup or price override clears wholesale cost + 2.5% platform fee + estimated Paystack fee.`,
    });
  }

  if (analytics.kpis.paidOrdersCount === 0) {
    insights.push({
      id: 'no-paid-orders-yet',
      severity: 'info',
      sourceType: 'verified_actual',
      category: 'operations',
      metricBasis: '0 paid orders in selected UTC window',
      title: 'No verified paid orders recorded in this period',
      detail:
        'Actual Profit figures reflect ₦0 until sandbox or verified customer orders settle. Use the Option A Simulator and Selling Price Recommendations below to benchmark margins before selling.',
    });
  } else {
    if (highestNetProfit.length > 0) {
      const top = highestNetProfit[0];
      insights.push({
        id: 'top-earner-sku',
        severity: 'positive',
        sourceType: 'verified_actual',
        category: 'profitability',
        metricBasis: `${top.unitsSold} sold unit(s) · ${top.marginPercent}% net margin`,
        title: `Top net profit contributor: ${top.productName}`,
        detail: `Generated ₦${(top.netProfitKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} net margin (${top.marginPercent}% net margin) across ${top.unitsSold} sold unit(s) after wholesale cost and Option A fees.`,
      });
    }

    if (weakOrNegativeProfitability.length > 0) {
      const weak = weakOrNegativeProfitability[0];
      insights.push({
        id: 'weak-margin-sku-reprice',
        severity: 'warning',
        sourceType: 'rule_suggestion',
        category: 'pricing',
        metricBasis: `${weak.marginPercent}% actual net margin (< 12% threshold)`,
        title: `Repricing recommended for low-margin SKU: ${weak.productName}`,
        detail: `Actual net margin is ${weak.marginPercent}% across ${weak.paidOrders} paid order(s). Consider lifting selling price toward the 15%–25% Option A target schedule to widen net earnings buffer.`,
      });
    }

    if (
      periodComparison.hasPreviousWindow &&
      periodComparison.previousRevenueKobo > 0 &&
      periodComparison.revenueDeltaPercent !== null &&
      periodComparison.revenueDeltaPercent <= -15
    ) {
      insights.push({
        id: 'period-revenue-decline',
        severity: 'warning',
        sourceType: 'verified_actual',
        category: 'profitability',
        metricBasis: `${periodComparison.revenueDeltaPercent}% vs ${periodComparison.previousLabel}`,
        title: `Period revenue declined ${Math.abs(periodComparison.revenueDeltaPercent)}% vs prior window`,
        detail: `Paid revenue moved from ₦${(periodComparison.previousRevenueKobo / 100).toLocaleString('en-NG')} in ${periodComparison.previousLabel} to ₦${(periodComparison.currentRevenueKobo / 100).toLocaleString('en-NG')}.`,
      });
    }

    if (analytics.kpis.refundRatePercent >= 10) {
      insights.push({
        id: 'elevated-refund-rate',
        severity: 'warning',
        sourceType: 'verified_actual',
        category: 'operations',
        metricBasis: `${analytics.kpis.refundRatePercent}% refund rate`,
        title: `Refund rate is ${analytics.kpis.refundRatePercent}% in selected period`,
        detail: `${analytics.kpis.refundedOrdersCount} order(s) were refunded and excluded from net earnings. Review fulfilment SLAs on affected categories.`,
      });
    }

    const lowTicketGatewayShare =
      analytics.kpis.grossPaidRevenueKobo > 0
        ? Math.round((analytics.kpis.gatewayFeesKobo / analytics.kpis.grossPaidRevenueKobo) * 1000) / 10
        : 0;
    if (lowTicketGatewayShare > 2.8) {
      insights.push({
        id: 'gateway-fee-drag',
        severity: 'info',
        sourceType: 'sandbox_estimate',
        category: 'pricing',
        metricBasis: `${lowTicketGatewayShare}% est. Paystack fee share`,
        title: `Estimated Paystack gateway fees represent ${lowTicketGatewayShare}% of gross revenue`,
        detail:
          'Orders between ₦2,500 and ₦10,000 absorb the ₦100 fixed Paystack component. Encouraging multi-unit bundles reduces per-unit gateway fee drag.',
      });
    }

    if (customerPatterns.uniqueBuyers >= 2 && customerPatterns.repeatPurchaseRatePercent < 25) {
      insights.push({
        id: 'retention-opportunity',
        severity: 'info',
        sourceType: 'rule_suggestion',
        category: 'retention',
        metricBasis: `${customerPatterns.repeatPurchaseRatePercent}% repeat purchase rate`,
        title: 'Opportunity to increase repeat-customer orders',
        detail: `Only ${customerPatterns.returningBuyers} of ${customerPatterns.uniqueBuyers} buyers ordered more than once (${customerPatterns.repeatPurchaseRatePercent}%). Consider activating Store Notices or capped Referral Rewards for follow-up orders.`,
      });
    }
  }

  const seedProd = eligibleProducts[0];
  const defaultSimulation = calculateSmartProfitOptionAKobo({
    unitCostKobo: seedProd?.supplierCostKobo ?? 610_000,
    unitSellingPriceKobo: seedProd
      ? computeResellerPriceKobo({
          supplierCostKobo: seedProd.supplierCostKobo,
          markupPercent,
          planId: params.planId,
          overrideNaira: overrides[seedProd.productId],
        })
      : 850_000,
    monthlyUnits: 40,
    unitsPerOrder: 1,
    platformFeeRateBps: DEFAULT_OPTION_A_PLATFORM_FEE_BPS,
    otherCostPerOrderKobo,
    otherCostPerUnitKobo,
  });

  return {
    generatedAt: new Date().toISOString(),
    dateRange: analytics.dateRange,
    actualProfit: {
      periodKpis: analytics.kpis,
      ledgerSummary,
      reconciledFromLedger: reconciliation.reconciled,
      reconciliation,
      additionalCostSettings: {
        otherCostPerOrderKobo,
        otherCostPerUnitKobo,
      },
      additionalPromoOrCustomCostsKobo,
      qualifiedReferralRewardsKobo,
      adjustedNetProfitKobo,
    },
    defaultSimulation,
    priceRecommendations,
    productProfitability: {
      hasInsufficientData: soldProducts.length === 0,
      soldProductCount: soldProducts.length,
      highestNetProfit,
      highestRevenue,
      lowestMargin,
      highRefundRisk,
      needsPriceAdjustment,
      weakOrNegativeProfitability,
    },
    trendAnalysis: {
      granularity: trendGranularity,
      series: trendSeries,
      productDemand,
      customerPatterns,
      periodComparison,
    },
    insights,
    methodologyNote:
      'Calculations use deterministic integer-kobo arithmetic and reconcileResellerLedger() against immutable M6 double-entry ledger transactions. Paystack gateway fees (1.5% + ₦100 waived < ₦2,500, capped at ₦2,000) are sandbox estimates; rule suggestions and estimates are tagged separately from verified actuals.',
  };
}

// ============================================================================
// M9.6 — SAFE CSV EXPORTS (FORMULA INJECTION SAFE, NO UNNECESSARY PII)
// ============================================================================

export type CsvReportType = 'pnl' | 'products' | 'marketing' | 'customers_summary';

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) || /^\s+[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

function formatKoboNumericNaira(kobo: number): string {
  return (Math.trunc(kobo) / 100).toFixed(2);
}

export function buildAnalyticsCsvExport(params: {
  reportType: CsvReportType;
  report: BusinessAnalyticsReport;
}): { filename: string; csv: string } {
  const { reportType, report } = params;
  const dateTag = report.dateRange.startIso && report.dateRange.endIso
    ? `${report.dateRange.startIso}_to_${report.dateRange.endIso}`
    : report.dateRange.preset;

  if (reportType === 'pnl') {
    const k = report.kpis;
    const headers = [
      'Section',
      'Date / Metric',
      'Paid Orders',
      'Refunded Orders',
      'Gross Selling Revenue (NGN)',
      'Supplier Cost (NGN)',
      'Gross Reseller Margin (NGN)',
      'Platform Fee 2.5% (NGN)',
      'Est. Gateway Fee (NGN)',
      'Total Fees (NGN)',
      'Net Reseller Earnings (NGN)',
      'Net Margin (%)',
      'Metric Definition',
    ];
    const rows: unknown[][] = report.charts.revenueVsProfitSeries.map((pt) => [
      'Daily Trend',
      pt.dateKey,
      pt.paidOrders,
      pt.refundedOrders,
      formatKoboNumericNaira(pt.revenueKobo),
      formatKoboNumericNaira(pt.supplierCostKobo),
      formatKoboNumericNaira(pt.grossResellerMarginKobo),
      formatKoboNumericNaira(pt.platformFeesKobo),
      formatKoboNumericNaira(pt.gatewayFeesKobo),
      formatKoboNumericNaira(pt.totalFeesKobo),
      formatKoboNumericNaira(pt.netProfitKobo),
      pt.revenueKobo > 0 ? roundPercent(pt.netProfitKobo, pt.revenueKobo).toFixed(1) : '0.0',
      'Paid non-refunded orders grouped by UTC order creation date.',
    ]);

    rows.push([
      'TOTAL',
      report.dateRange.label,
      k.paidOrdersCount,
      k.refundedOrdersCount,
      formatKoboNumericNaira(k.grossPaidRevenueKobo),
      formatKoboNumericNaira(k.supplierCostKobo),
      formatKoboNumericNaira(k.grossResellerMarginKobo),
      formatKoboNumericNaira(k.platformFeesKobo),
      formatKoboNumericNaira(k.gatewayFeesKobo),
      formatKoboNumericNaira(k.totalFeesKobo),
      formatKoboNumericNaira(k.netProfitKobo),
      k.netMarginPercent.toFixed(1),
      'Matches Analytics Dashboard KPI totals. Gateway fees are sandbox estimates; refunded/failed orders excluded.',
    ]);

    return {
      filename: `hustlehub-pnl-${dateTag}.csv`,
      csv: buildCsvDocument(headers, rows),
    };
  }

  if (reportType === 'products') {
    const headers = [
      'Product ID',
      'Product Name',
      'Category',
      'Plan Eligibility',
      'Source Classification',
      'Paid Orders',
      'Units Sold',
      'Refunded Orders',
      'Gross Selling Revenue (NGN)',
      'Supplier Cost (NGN)',
      'Gross Reseller Margin (NGN)',
      'Platform Fee (NGN)',
      'Est. Gateway Fee (NGN)',
      'Total Fees (NGN)',
      'Net Reseller Earnings (NGN)',
      'Net Margin (%)',
      'Refund Rate (%)',
      'Performance Tier',
    ];
    const rows: unknown[][] = report.productPerformance.map((p) => [
      p.productId,
      p.productName,
      p.category,
      p.subscriptionEligibility,
      p.isDemoData ? 'Demo Data' : 'Approved Supplier',
      p.paidOrders,
      p.unitsSold,
      p.refundedOrders,
      formatKoboNumericNaira(p.grossRevenueKobo),
      formatKoboNumericNaira(p.supplierCostKobo),
      formatKoboNumericNaira(p.grossRevenueKobo - p.supplierCostKobo),
      formatKoboNumericNaira(p.platformFeesKobo),
      formatKoboNumericNaira(p.gatewayFeesKobo),
      formatKoboNumericNaira(p.totalFeesKobo),
      formatKoboNumericNaira(p.netProfitKobo),
      p.marginPercent.toFixed(1),
      p.refundRatePercent.toFixed(1),
      p.tierLabel,
    ]);
    const k = report.kpis;
    rows.push([
      'TOTAL',
      'All Filtered Products',
      report.filters.category,
      report.filters.tier,
      'Aggregate',
      k.paidOrdersCount,
      k.totalUnitsSold,
      k.refundedOrdersCount,
      formatKoboNumericNaira(k.grossPaidRevenueKobo),
      formatKoboNumericNaira(k.supplierCostKobo),
      formatKoboNumericNaira(k.grossResellerMarginKobo),
      formatKoboNumericNaira(k.platformFeesKobo),
      formatKoboNumericNaira(k.gatewayFeesKobo),
      formatKoboNumericNaira(k.totalFeesKobo),
      formatKoboNumericNaira(k.netProfitKobo),
      k.netMarginPercent.toFixed(1),
      k.refundRatePercent.toFixed(1),
      'Matches Dashboard KPI Totals',
    ]);
    return {
      filename: `hustlehub-products-${dateTag}.csv`,
      csv: buildCsvDocument(headers, rows),
    };
  }

  if (reportType === 'marketing') {
    const m = report.marketingAnalytics;
    const headers = [
      'Type',
      'Campaign / Channel',
      'Channel',
      'Status',
      'Total Visits',
      'Unique Visits',
      'Attributed Paid Orders',
      'Conversion Rate (%)',
      'Attributed Revenue (NGN)',
      'Notes',
    ];
    const rows: unknown[][] = m.campaignBreakdown.map((c) => [
      'Campaign Link',
      `${c.label} (${c.campaign})`,
      c.channel,
      c.active ? 'active' : 'paused',
      c.totalVisits,
      c.uniqueVisits,
      c.attributedOrders,
      c.conversionRatePercent.toFixed(1),
      formatKoboNumericNaira(c.attributedRevenueKobo),
      'Excludes refunded orders; unique visits deduplicated daily without PII.',
    ]);
    rows.push([
      'Referrals',
      'Store Referral Programme',
      'referral',
      'qualified_only',
      0,
      0,
      m.referralsSummary.qualifiedCount,
      0,
      formatKoboNumericNaira(m.referralsSummary.netQualifiedRewardsKobo),
      `Pending: ${m.referralsSummary.pendingCount}, Reversed Refund: ${m.referralsSummary.reversedRefundCount}, Rejected Abuse: ${m.referralsSummary.rejectedAbuseCount}`,
    ]);
    rows.push([
      'TOTAL',
      'All Tracking Links',
      'all',
      `${m.activeLinksCount} active`,
      m.totalVisits,
      m.uniqueVisits,
      m.attributedOrdersCount,
      m.attributedConversionRatePercent.toFixed(1),
      formatKoboNumericNaira(m.attributedPaidRevenueKobo),
      'Matches Marketing Analytics KPIs',
    ]);
    return {
      filename: `hustlehub-marketing-${dateTag}.csv`,
      csv: buildCsvDocument(headers, rows),
    };
  }

  // customers_summary (privacy-preserving: exports NO raw customer email PII)
  const ca = report.customerAnalytics;
  const headers = [
    'Record Type',
    'Customer Reference (PII Redacted)',
    'Anonymized Flag',
    'Paid Orders',
    'Refunded Orders',
    'Net Spend (NGN)',
    'Last Order UTC',
    'Privacy Note',
  ];
  const rows: unknown[][] = ca.topCustomers.map((c, idx) => [
    'Buyer Cohort Row',
    c.anonymized ? 'Anonymized Customer' : `${c.displayName} (#${idx + 1})`,
    c.anonymized ? 'true' : 'false',
    c.paidOrderCount,
    c.refundedOrderCount,
    formatKoboNumericNaira(c.netSpendKobo),
    c.lastOrderAt || 'N/A',
    'Customer emails and personal identifiers omitted from analytics CSV exports.',
  ]);
  rows.push([
    'SUMMARY',
    `Unique: ${ca.uniqueBuyers} (New: ${ca.newBuyers}, Returning: ${ca.returningBuyers})`,
    `Anonymized: ${ca.anonymizedCustomersCount}`,
    report.kpis.paidOrdersCount,
    report.kpis.refundedOrdersCount,
    formatKoboNumericNaira(report.kpis.grossPaidRevenueKobo),
    `${ca.repeatPurchaseRatePercent.toFixed(1)}% repeat rate`,
    'Matches Customer Analytics KPIs',
  ]);
  return {
    filename: `hustlehub-customers-summary-${dateTag}.csv`,
    csv: buildCsvDocument(headers, rows),
  };
}
