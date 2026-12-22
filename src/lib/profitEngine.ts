export interface ProfitPreviewInput {
  wholesaleCost: number;
  retailPrice: number;
  estimatedMonthlyUnits: number;
  platformFeePercent: number;
}

export interface ProfitPreviewResult {
  grossRevenue: number;
  wholesaleTotal: number;
  platformFeeAmount: number;
  estimatedNetProfit: number;
  unitMarginAmount: number;
  marginPercent: number;
  isViable: boolean;
}

export function calculateDemonstrationProfit(input: ProfitPreviewInput): ProfitPreviewResult {
  const cost = Math.max(0, Number.isFinite(input.wholesaleCost) ? input.wholesaleCost : 0);
  const price = Math.max(0, Number.isFinite(input.retailPrice) ? input.retailPrice : 0);
  const units = Math.max(0, Math.floor(Number.isFinite(input.estimatedMonthlyUnits) ? input.estimatedMonthlyUnits : 0));
  const feePct = Math.min(100, Math.max(0, Number.isFinite(input.platformFeePercent) ? input.platformFeePercent : 0));

  const grossRevenue = roundCurrency(price * units);
  const wholesaleTotal = roundCurrency(cost * units);
  const platformFeeAmount = roundCurrency(grossRevenue * (feePct / 100));
  const estimatedNetProfit = roundCurrency(grossRevenue - wholesaleTotal - platformFeeAmount);
  const unitMarginAmount = units > 0 ? roundCurrency(estimatedNetProfit / units) : roundCurrency(price - cost - price * (feePct / 100));
  const marginPercent = grossRevenue > 0 ? Math.round((estimatedNetProfit / grossRevenue) * 1000) / 10 : 0;

  return {
    grossRevenue,
    wholesaleTotal,
    platformFeeAmount,
    estimatedNetProfit,
    unitMarginAmount,
    marginPercent,
    isViable: unitMarginAmount > 0,
  };
}

export interface MarketplaceGrossMarginInput {
  customerPaymentNaira: number;
  supplierProductCostNaira: number;
}

export interface MarketplaceGrossMarginResult {
  customerPaymentNaira: number;
  supplierProductCostNaira: number;
  resellerGrossMarginNaira: number;
}

export function calculateMarketplaceGrossMargin(
  input: MarketplaceGrossMarginInput,
): MarketplaceGrossMarginResult {
  const customerPaymentNaira = Math.max(
    0,
    Number.isFinite(input.customerPaymentNaira) ? roundCurrency(input.customerPaymentNaira) : 0,
  );
  const supplierProductCostNaira = Math.max(
    0,
    Number.isFinite(input.supplierProductCostNaira)
      ? roundCurrency(input.supplierProductCostNaira)
      : 0,
  );
  const resellerGrossMarginNaira = roundCurrency(
    customerPaymentNaira - supplierProductCostNaira,
  );

  return {
    customerPaymentNaira,
    supplierProductCostNaira,
    resellerGrossMarginNaira,
  };
}

import { estimatePaystackGatewayFeeKobo } from './orders.ts';

export const DEFAULT_OPTION_A_PLATFORM_FEE_PERCENT = 2.5;
export const DEFAULT_OPTION_A_PLATFORM_FEE_BPS = 250;

export interface SmartProfitOptionAKoboInput {
  unitCostKobo: number;
  unitSellingPriceKobo: number;
  monthlyUnits: number;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
}

export interface SmartProfitOptionAKoboResult {
  unitCostKobo: number;
  unitSellingPriceKobo: number;
  monthlyUnits: number;
  unitsPerOrder: number;
  platformFeeRateBps: number;
  otherCostPerOrderKobo: number;
  otherCostPerUnitKobo: number;
  gatewayFeeEstimated: true;
  perOrderSellingKobo: number;
  perOrderCostKobo: number;
  perOrderPlatformFeeKobo: number;
  perOrderGatewayFeeKobo: number;
  perOrderTotalFeesKobo: number;
  perOrderNetProfitKobo: number;
  perOrderAdditionalCostKobo: number;
  perOrderAdjustedNetProfitKobo: number;
  monthlyGrossRevenueKobo: number;
  monthlySupplierCostKobo: number;
  monthlyPlatformFeesKobo: number;
  monthlyGatewayFeesKobo: number;
  monthlyTotalFeesKobo: number;
  monthlyNetProfitKobo: number;
  monthlyAdditionalCostKobo: number;
  monthlyAdjustedNetProfitKobo: number;
  unitMarginKobo: number;
  adjustedUnitMarginKobo: number;
  netMarginPercent: number;
  adjustedNetMarginPercent: number;
  markupPercent: number;
  breakEvenUnitPriceKobo: number;
  adjustedBreakEvenUnitPriceKobo: number;
  isViable: boolean;
  isAdjustedViable: boolean;
}

export interface SellingPriceScenarioPoint {
  label: string;
  targetMarginPercent: number | null;
  unitSellingPriceKobo: number;
  perOrderSellingKobo: number;
  perOrderCostKobo: number;
  perOrderPlatformFeeKobo: number;
  perOrderGatewayFeeKobo: number;
  perOrderAdditionalCostKobo: number;
  perOrderNetProfitKobo: number;
  perOrderAdjustedNetProfitKobo: number;
  netMarginPercent: number;
  adjustedNetMarginPercent: number;
  isCheckoutViable: boolean;
  isAdjustedViable: boolean;
}

export interface CustomTargetMarginScenarioResult {
  targetNetMarginPercent: number;
  recommendedUnitPriceKobo: number;
  marketPriceKobo: null;
  marketPriceStatus: 'not_connected';
  marketPriceNote: string;
  simulation: SmartProfitOptionAKoboResult;
}

function clampNonNegativeInt(val: number | undefined): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.trunc(val));
}

export function findBreakEvenSellingPriceKobo(params: {
  unitCostKobo: number;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
}): number {
  const unitCostKobo = clampNonNegativeInt(params.unitCostKobo);
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(params.unitsPerOrder ?? 1)));
  const bps = Math.max(
    0,
    Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)),
  );
  const otherPerOrder = clampNonNegativeInt(params.otherCostPerOrderKobo);
  const otherPerUnit = clampNonNegativeInt(params.otherCostPerUnitKobo);
  const totalFixedExtraPerOrder = otherPerOrder + otherPerUnit * unitsPerOrder;
  if (unitCostKobo === 0 && totalFixedExtraPerOrder === 0) return 0;

  let low = unitCostKobo + otherPerUnit;
  let high = Math.max(low * 3 + totalFixedExtraPerOrder + 250_000, 500_000);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const total = mid * unitsPerOrder;
    const cost = unitCostKobo * unitsPerOrder;
    const plat = Math.round((total * bps) / 10000);
    const gw = estimatePaystackGatewayFeeKobo(total);
    if (total - cost - plat - gw - totalFixedExtraPerOrder >= 0) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low;
}

export function findTargetMarginSellingPriceKobo(params: {
  unitCostKobo: number;
  targetNetMarginPercent: number;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
}): number {
  const unitCostKobo = clampNonNegativeInt(params.unitCostKobo);
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(params.unitsPerOrder ?? 1)));
  const bps = Math.max(
    0,
    Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)),
  );
  const otherPerOrder = clampNonNegativeInt(params.otherCostPerOrderKobo);
  const otherPerUnit = clampNonNegativeInt(params.otherCostPerUnitKobo);
  const totalFixedExtraPerOrder = otherPerOrder + otherPerUnit * unitsPerOrder;
  const targetRatio = Math.max(0, Math.min(0.85, params.targetNetMarginPercent / 100));
  if (unitCostKobo === 0 && totalFixedExtraPerOrder === 0) return 0;

  let low = findBreakEvenSellingPriceKobo({
    unitCostKobo,
    unitsPerOrder,
    platformFeeRateBps: bps,
    otherCostPerOrderKobo: otherPerOrder,
    otherCostPerUnitKobo: otherPerUnit,
  });
  let high = Math.max(low * 5 + totalFixedExtraPerOrder + 300_000, 50_000_000);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const total = mid * unitsPerOrder;
    const cost = unitCostKobo * unitsPerOrder;
    const plat = Math.round((total * bps) / 10000);
    const gw = estimatePaystackGatewayFeeKobo(total);
    const net = total - cost - plat - gw - totalFixedExtraPerOrder;
    if (total > 0 && net / total >= targetRatio) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  // Round up cleanly to nearest ₦50 (5,000 kobo) when price >= ₦500 for reseller usability
  return low >= 50_000 ? Math.ceil(low / 5_000) * 5_000 : low;
}

export function calculateSmartProfitOptionAKobo(
  input: SmartProfitOptionAKoboInput,
): SmartProfitOptionAKoboResult {
  const unitCostKobo = clampNonNegativeInt(input.unitCostKobo);
  const unitSellingPriceKobo = clampNonNegativeInt(input.unitSellingPriceKobo);
  const monthlyUnits = clampNonNegativeInt(input.monthlyUnits);
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(input.unitsPerOrder ?? 1)));
  const platformFeeRateBps = Math.max(
    0,
    Math.min(5000, Math.trunc(input.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)),
  );
  const otherCostPerOrderKobo = clampNonNegativeInt(input.otherCostPerOrderKobo);
  const otherCostPerUnitKobo = clampNonNegativeInt(input.otherCostPerUnitKobo);

  const perOrderSellingKobo = unitSellingPriceKobo * unitsPerOrder;
  const perOrderCostKobo = unitCostKobo * unitsPerOrder;
  const perOrderPlatformFeeKobo = Math.round((perOrderSellingKobo * platformFeeRateBps) / 10000);
  const perOrderGatewayFeeKobo = estimatePaystackGatewayFeeKobo(perOrderSellingKobo);
  const perOrderTotalFeesKobo = perOrderPlatformFeeKobo + perOrderGatewayFeeKobo;
  // Option A net profit before optional promo/custom costs (never double-counts fees)
  const perOrderNetProfitKobo = perOrderSellingKobo - perOrderCostKobo - perOrderTotalFeesKobo;
  const perOrderAdditionalCostKobo =
    otherCostPerOrderKobo + otherCostPerUnitKobo * unitsPerOrder;
  const perOrderAdjustedNetProfitKobo = perOrderNetProfitKobo - perOrderAdditionalCostKobo;

  // Scale monthly simulation cleanly by order equivalent
  const orderCountEquivalent = monthlyUnits / unitsPerOrder;
  const monthlyGrossRevenueKobo = unitSellingPriceKobo * monthlyUnits;
  const monthlySupplierCostKobo = unitCostKobo * monthlyUnits;
  const monthlyPlatformFeesKobo = Math.round(perOrderPlatformFeeKobo * orderCountEquivalent);
  const monthlyGatewayFeesKobo = Math.round(perOrderGatewayFeeKobo * orderCountEquivalent);
  const monthlyTotalFeesKobo = monthlyPlatformFeesKobo + monthlyGatewayFeesKobo;
  const monthlyNetProfitKobo =
    monthlyGrossRevenueKobo - monthlySupplierCostKobo - monthlyTotalFeesKobo;
  const monthlyAdditionalCostKobo =
    Math.round(otherCostPerOrderKobo * orderCountEquivalent) +
    otherCostPerUnitKobo * monthlyUnits;
  const monthlyAdjustedNetProfitKobo = monthlyNetProfitKobo - monthlyAdditionalCostKobo;

  const unitMarginKobo = Math.round(perOrderNetProfitKobo / unitsPerOrder);
  const adjustedUnitMarginKobo = Math.round(perOrderAdjustedNetProfitKobo / unitsPerOrder);
  const netMarginPercent =
    perOrderSellingKobo > 0
      ? Math.round((perOrderNetProfitKobo / perOrderSellingKobo) * 1000) / 10
      : 0;
  const adjustedNetMarginPercent =
    perOrderSellingKobo > 0
      ? Math.round((perOrderAdjustedNetProfitKobo / perOrderSellingKobo) * 1000) / 10
      : 0;
  const markupPercent =
    unitCostKobo > 0
      ? Math.round(((unitSellingPriceKobo - unitCostKobo) / unitCostKobo) * 1000) / 10
      : 0;
  const breakEvenUnitPriceKobo = findBreakEvenSellingPriceKobo({
    unitCostKobo,
    unitsPerOrder,
    platformFeeRateBps,
  });
  const adjustedBreakEvenUnitPriceKobo = findBreakEvenSellingPriceKobo({
    unitCostKobo,
    unitsPerOrder,
    platformFeeRateBps,
    otherCostPerOrderKobo,
    otherCostPerUnitKobo,
  });

  return {
    unitCostKobo,
    unitSellingPriceKobo,
    monthlyUnits,
    unitsPerOrder,
    platformFeeRateBps,
    otherCostPerOrderKobo,
    otherCostPerUnitKobo,
    gatewayFeeEstimated: true,
    perOrderSellingKobo,
    perOrderCostKobo,
    perOrderPlatformFeeKobo,
    perOrderGatewayFeeKobo,
    perOrderTotalFeesKobo,
    perOrderNetProfitKobo,
    perOrderAdditionalCostKobo,
    perOrderAdjustedNetProfitKobo,
    monthlyGrossRevenueKobo,
    monthlySupplierCostKobo,
    monthlyPlatformFeesKobo,
    monthlyGatewayFeesKobo,
    monthlyTotalFeesKobo,
    monthlyNetProfitKobo,
    monthlyAdditionalCostKobo,
    monthlyAdjustedNetProfitKobo,
    unitMarginKobo,
    adjustedUnitMarginKobo,
    netMarginPercent,
    adjustedNetMarginPercent,
    markupPercent,
    breakEvenUnitPriceKobo,
    adjustedBreakEvenUnitPriceKobo,
    isViable: perOrderNetProfitKobo > 0,
    isAdjustedViable: perOrderAdjustedNetProfitKobo > 0,
  };
}

export function computeCustomTargetMarginScenario(params: {
  unitCostKobo: number;
  targetNetMarginPercent: number;
  monthlyUnits?: number;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
}): CustomTargetMarginScenarioResult {
  const clampedTarget = Math.max(
    1,
    Math.min(75, Number.isFinite(params.targetNetMarginPercent) ? params.targetNetMarginPercent : 20),
  );
  const recommendedUnitPriceKobo = findTargetMarginSellingPriceKobo({
    unitCostKobo: params.unitCostKobo,
    targetNetMarginPercent: clampedTarget,
    unitsPerOrder: params.unitsPerOrder,
    platformFeeRateBps: params.platformFeeRateBps,
    otherCostPerOrderKobo: params.otherCostPerOrderKobo,
    otherCostPerUnitKobo: params.otherCostPerUnitKobo,
  });

  const simulation = calculateSmartProfitOptionAKobo({
    unitCostKobo: params.unitCostKobo,
    unitSellingPriceKobo: recommendedUnitPriceKobo,
    monthlyUnits: params.monthlyUnits ?? 30,
    unitsPerOrder: params.unitsPerOrder ?? 1,
    platformFeeRateBps: params.platformFeeRateBps,
    otherCostPerOrderKobo: params.otherCostPerOrderKobo,
    otherCostPerUnitKobo: params.otherCostPerUnitKobo,
  });

  return {
    targetNetMarginPercent: Math.round(clampedTarget * 10) / 10,
    recommendedUnitPriceKobo,
    marketPriceKobo: null,
    marketPriceStatus: 'not_connected',
    marketPriceNote:
      'No verified external market-price feed is connected. Targets are calculated from Option A fees and entered costs.',
    simulation,
  };
}

export function evaluateMultiPriceScenariosKobo(params: {
  unitCostKobo: number;
  candidatePrices: Array<{
    label: string;
    targetMarginPercent?: number | null;
    unitSellingPriceKobo: number;
  }>;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
  otherCostPerOrderKobo?: number;
  otherCostPerUnitKobo?: number;
}): SellingPriceScenarioPoint[] {
  return params.candidatePrices.map((cand) => {
    const sim = calculateSmartProfitOptionAKobo({
      unitCostKobo: params.unitCostKobo,
      unitSellingPriceKobo: cand.unitSellingPriceKobo,
      monthlyUnits: params.unitsPerOrder ?? 1,
      unitsPerOrder: params.unitsPerOrder ?? 1,
      platformFeeRateBps: params.platformFeeRateBps,
      otherCostPerOrderKobo: params.otherCostPerOrderKobo,
      otherCostPerUnitKobo: params.otherCostPerUnitKobo,
    });
    return {
      label: cand.label,
      targetMarginPercent: cand.targetMarginPercent ?? null,
      unitSellingPriceKobo: sim.unitSellingPriceKobo,
      perOrderSellingKobo: sim.perOrderSellingKobo,
      perOrderCostKobo: sim.perOrderCostKobo,
      perOrderPlatformFeeKobo: sim.perOrderPlatformFeeKobo,
      perOrderGatewayFeeKobo: sim.perOrderGatewayFeeKobo,
      perOrderAdditionalCostKobo: sim.perOrderAdditionalCostKobo,
      perOrderNetProfitKobo: sim.perOrderNetProfitKobo,
      perOrderAdjustedNetProfitKobo: sim.perOrderAdjustedNetProfitKobo,
      netMarginPercent: sim.netMarginPercent,
      adjustedNetMarginPercent: sim.adjustedNetMarginPercent,
      isCheckoutViable: sim.isViable,
      isAdjustedViable: sim.isAdjustedViable,
    };
  });
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
