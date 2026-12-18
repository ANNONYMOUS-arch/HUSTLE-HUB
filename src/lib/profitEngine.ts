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
}

export interface SmartProfitOptionAKoboResult {
  unitCostKobo: number;
  unitSellingPriceKobo: number;
  monthlyUnits: number;
  unitsPerOrder: number;
  platformFeeRateBps: number;
  gatewayFeeEstimated: true;
  perOrderSellingKobo: number;
  perOrderCostKobo: number;
  perOrderPlatformFeeKobo: number;
  perOrderGatewayFeeKobo: number;
  perOrderTotalFeesKobo: number;
  perOrderNetProfitKobo: number;
  monthlyGrossRevenueKobo: number;
  monthlySupplierCostKobo: number;
  monthlyPlatformFeesKobo: number;
  monthlyGatewayFeesKobo: number;
  monthlyTotalFeesKobo: number;
  monthlyNetProfitKobo: number;
  unitMarginKobo: number;
  netMarginPercent: number;
  markupPercent: number;
  breakEvenUnitPriceKobo: number;
  isViable: boolean;
}

export function findBreakEvenSellingPriceKobo(params: {
  unitCostKobo: number;
  unitsPerOrder?: number;
  platformFeeRateBps?: number;
}): number {
  const unitCostKobo = Math.max(0, Math.trunc(params.unitCostKobo));
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(params.unitsPerOrder ?? 1)));
  const bps = Math.max(0, Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)));
  if (unitCostKobo === 0) return 0;

  let low = unitCostKobo;
  let high = Math.max(unitCostKobo * 3 + 250_000, 500_000);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const total = mid * unitsPerOrder;
    const cost = unitCostKobo * unitsPerOrder;
    const plat = Math.round((total * bps) / 10000);
    const gw = estimatePaystackGatewayFeeKobo(total);
    if (total - cost - plat - gw >= 0) {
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
}): number {
  const unitCostKobo = Math.max(0, Math.trunc(params.unitCostKobo));
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(params.unitsPerOrder ?? 1)));
  const bps = Math.max(0, Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)));
  const targetRatio = Math.max(0, Math.min(0.85, params.targetNetMarginPercent / 100));
  if (unitCostKobo === 0) return 0;

  let low = findBreakEvenSellingPriceKobo({ unitCostKobo, unitsPerOrder, platformFeeRateBps: bps });
  let high = Math.max(low * 4 + 300_000, 50_000_000);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const total = mid * unitsPerOrder;
    const cost = unitCostKobo * unitsPerOrder;
    const plat = Math.round((total * bps) / 10000);
    const gw = estimatePaystackGatewayFeeKobo(total);
    const net = total - cost - plat - gw;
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
  const unitCostKobo = Math.max(0, Math.trunc(input.unitCostKobo));
  const unitSellingPriceKobo = Math.max(0, Math.trunc(input.unitSellingPriceKobo));
  const monthlyUnits = Math.max(0, Math.trunc(input.monthlyUnits));
  const unitsPerOrder = Math.max(1, Math.min(50, Math.trunc(input.unitsPerOrder ?? 1)));
  const platformFeeRateBps = Math.max(
    0,
    Math.min(5000, Math.trunc(input.platformFeeRateBps ?? DEFAULT_OPTION_A_PLATFORM_FEE_BPS)),
  );

  const perOrderSellingKobo = unitSellingPriceKobo * unitsPerOrder;
  const perOrderCostKobo = unitCostKobo * unitsPerOrder;
  const perOrderPlatformFeeKobo = Math.round((perOrderSellingKobo * platformFeeRateBps) / 10000);
  const perOrderGatewayFeeKobo = estimatePaystackGatewayFeeKobo(perOrderSellingKobo);
  const perOrderTotalFeesKobo = perOrderPlatformFeeKobo + perOrderGatewayFeeKobo;
  const perOrderNetProfitKobo = perOrderSellingKobo - perOrderCostKobo - perOrderTotalFeesKobo;

  // Scale monthly simulation cleanly by order equivalent
  const orderCountEquivalent = monthlyUnits / unitsPerOrder;
  const monthlyGrossRevenueKobo = unitSellingPriceKobo * monthlyUnits;
  const monthlySupplierCostKobo = unitCostKobo * monthlyUnits;
  const monthlyPlatformFeesKobo = Math.round(perOrderPlatformFeeKobo * orderCountEquivalent);
  const monthlyGatewayFeesKobo = Math.round(perOrderGatewayFeeKobo * orderCountEquivalent);
  const monthlyTotalFeesKobo = monthlyPlatformFeesKobo + monthlyGatewayFeesKobo;
  const monthlyNetProfitKobo =
    monthlyGrossRevenueKobo - monthlySupplierCostKobo - monthlyTotalFeesKobo;

  const unitMarginKobo = Math.round(perOrderNetProfitKobo / unitsPerOrder);
  const netMarginPercent =
    perOrderSellingKobo > 0
      ? Math.round((perOrderNetProfitKobo / perOrderSellingKobo) * 1000) / 10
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

  return {
    unitCostKobo,
    unitSellingPriceKobo,
    monthlyUnits,
    unitsPerOrder,
    platformFeeRateBps,
    gatewayFeeEstimated: true,
    perOrderSellingKobo,
    perOrderCostKobo,
    perOrderPlatformFeeKobo,
    perOrderGatewayFeeKobo,
    perOrderTotalFeesKobo,
    perOrderNetProfitKobo,
    monthlyGrossRevenueKobo,
    monthlySupplierCostKobo,
    monthlyPlatformFeesKobo,
    monthlyGatewayFeesKobo,
    monthlyTotalFeesKobo,
    monthlyNetProfitKobo,
    unitMarginKobo,
    netMarginPercent,
    markupPercent,
    breakEvenUnitPriceKobo,
    isViable: perOrderNetProfitKobo > 0,
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
