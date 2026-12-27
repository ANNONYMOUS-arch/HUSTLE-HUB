import {
  calculatePlanPricing,
  INTRO_MONTHLY_DISCOUNT_BPS,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  INTRO_MONTHLY_PROMO_CODE,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  type BillingPeriod,
  type PlanId,
} from '../data/pricing.ts';

export { INTRO_MONTHLY_DISCOUNT_BPS, INTRO_MONTHLY_DISCOUNT_PERCENT, INTRO_MONTHLY_PROMO_CODE };

export type PaymentStatus = 'pending' | 'successful' | 'failed' | 'expired' | 'refunded';

export type SubscriptionStatus = 'inactive' | 'pending' | 'active' | 'expired' | 'cancelled';

export type PaymentChannel = 'bank_transfer' | 'card';

export interface ProviderComparisonRow {
  criterion: string;
  paystack: string;
  flutterwave: string;
}

export interface PaymentProviderSummary {
  recommendedProvider: 'paystack';
  recommendedLabel: string;
  recommendationRationale: string[];
  comparisonRows: ProviderComparisonRow[];
  vatNotice: string;
}

export const PAYMENT_PROVIDER_COMPARISON: PaymentProviderSummary = {
  recommendedProvider: 'paystack',
  recommendedLabel: 'Paystack (Recommended Primary Gateway for Nigeria)',
  recommendationRationale: [
    'Lower local collection fee: 1.5% + ₦100 with the ₦100 flat fee waived below ₦2,500 (helpful for frequent airtime and data orders on Starter stores).',
    'Dedicated Virtual Accounts (DVA) fee is 1% capped at ₦300 for automated bank-transfer reconciliation.',
    'Webhook authenticity uses cryptographic HMAC-SHA512 signatures (x-paystack-signature over raw request body) rather than static shared-header comparison alone.',
    'Native NGN sandbox test environment and direct REST verification endpoints align cleanly with our Express backend without adding heavy SDK lock-in.',
  ],
  comparisonRows: [
    {
      criterion: 'Local Cards & Bank Transfer Fee',
      paystack: '1.5% + ₦100 (₦100 waived under ₦2,500; capped at ₦2,000)',
      flutterwave: '2.0% (1.4% + 0.6% platform fee; capped at ₦2,000)',
    },
    {
      criterion: 'International Cards',
      paystack: '3.9% + ₦100 (Amex 4.5%)',
      flutterwave: '4.8% (uncapped)',
    },
    {
      criterion: 'Bank Transfer / Virtual Accounts',
      paystack: 'Pay with Transfer + Dedicated Virtual Accounts (1%, capped at ₦300)',
      flutterwave: 'Bank Transfer + Virtual Accounts supported',
    },
    {
      criterion: 'NGN Payout Transfers',
      paystack: '₦10 (≤ ₦5,000), ₦25 (₦5,001–₦50,000), ₦50 (> ₦50,000)',
      flutterwave: 'Tiered NGN transfer fees per payout rail',
    },
    {
      criterion: 'Webhook Security',
      paystack: 'HMAC-SHA512 signature (x-paystack-signature) over raw JSON payload',
      flutterwave: 'Static secret hash header (verif-hash)',
    },
    {
      criterion: 'Sandbox & Express Fit',
      paystack: 'Clean REST verify/init + simulated test channels in test mode',
      flutterwave: 'v3 REST verify endpoint + test cards in sandbox mode',
    },
  ],
  vatNotice: 'Note: 7.5% Nigerian VAT applies to processor transaction fees.',
};

export const INTRO_MONTHLY_DISCOUNTED_AMOUNTS_KOBO: Readonly<Record<PlanId, number>> = {
  starter: 425000, // Starter 1st Month (₦4,250 = ₦5,000 - 15%)
  pro: 1530000, // Pro 1st Month (₦15,300 = ₦18,000 - 15%)
};

export const ALLOWED_SUBSCRIPTION_AMOUNTS_KOBO: ReadonlySet<number> = new Set([
  425000, // Starter Intro First Month (₦4,250)
  500000, // Starter Monthly (₦5,000)
  1350000, // Starter 3 Months (₦13,500)
  5000000, // Starter Yearly (₦50,000)
  1530000, // Pro Intro First Month (₦15,300)
  1800000, // Pro Monthly (₦18,000)
  4860000, // Pro 3 Months (₦48,600)
  18000000, // Pro Yearly (₦180,000)
]);

export interface PlanPricingKobo {
  planId: PlanId;
  billingPeriod: BillingPeriod;
  currency: 'NGN';
  monthlyPriceKobo: number;
  regularTotalKobo: number;
  originalAmountKobo: number;
  discountKobo: number;
  discountAmountKobo: number;
  amountKobo: number;
  amountNaira: number;
  renewalAmountKobo: number;
  introPromoApplied: boolean;
  introPromoCode: string;
  durationDays: number;
  durationLabel: string;
}

export interface IntroPromoEligibilitySummary {
  eligible: boolean;
  promoCode: typeof INTRO_MONTHLY_PROMO_CODE;
  discountPercent: number;
  alreadyRedeemed: boolean;
  reason: string;
  starter: PlanPricingKobo;
  pro: PlanPricingKobo;
}

export function normalizeEmailForPromo(email: string): string {
  const trimmed = String(email || '').trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0) return trimmed;
  let local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const plusIndex = local.indexOf('+');
    if (plusIndex !== -1) {
      local = local.slice(0, plusIndex);
    }
    local = local.replace(/\./g, '');
    return `${local}@gmail.com`;
  }
  return `${local}@${domain}`;
}

export function nairaToKobo(amountNaira: number): number {
  if (!Number.isFinite(amountNaira) || amountNaira < 0) {
    return 0;
  }
  return Math.round(amountNaira * 100);
}

export function formatKoboAsNaira(amountKobo: number): string {
  const safeKobo = Number.isFinite(amountKobo) ? Math.trunc(amountKobo) : 0;
  const sign = safeKobo < 0 ? '-' : '';
  const absKobo = Math.abs(safeKobo);
  const wholeNaira = Math.trunc(absKobo / 100);
  const remainderKobo = absKobo % 100;
  const formattedWhole = wholeNaira.toLocaleString('en-NG');
  if (remainderKobo === 0) {
    return `${sign}₦${formattedWhole}`;
  }
  return `${sign}₦${formattedWhole}.${String(remainderKobo).padStart(2, '0')}`;
}

export function getPlanPricingKobo(
  planId: PlanId,
  billingPeriod: BillingPeriod,
  options?: { introPromoEligible?: boolean },
): PlanPricingKobo {
  const baseMonthlyNaira =
    planId === 'pro' ? PRO_MONTHLY_PRICE_NAIRA : STARTER_MONTHLY_PRICE_NAIRA;
  const monthlyPriceKobo = baseMonthlyNaira * 100;
  const calc = calculatePlanPricing(planId, billingPeriod);
  const regularTotalKobo = calc.regularTotalNaira * 100;
  const baseAmountKobo = calc.totalPayableNaira * 100;
  const durationDays =
    billingPeriod === 'yearly' ? 365 : billingPeriod === 'quarterly' ? 90 : 30;

  const applyIntroPromo =
    billingPeriod === 'monthly' && options?.introPromoEligible === true;
  const introDiscountKobo = applyIntroPromo
    ? Math.trunc((regularTotalKobo * INTRO_MONTHLY_DISCOUNT_BPS) / 10000)
    : 0;
  const amountKobo = applyIntroPromo ? regularTotalKobo - introDiscountKobo : baseAmountKobo;
  const discountKobo = regularTotalKobo - amountKobo;

  return {
    planId,
    billingPeriod,
    currency: 'NGN',
    monthlyPriceKobo,
    regularTotalKobo,
    originalAmountKobo: regularTotalKobo,
    discountKobo,
    discountAmountKobo: discountKobo,
    amountKobo,
    amountNaira: amountKobo / 100,
    renewalAmountKobo: baseAmountKobo,
    introPromoApplied: applyIntroPromo,
    introPromoCode: applyIntroPromo ? INTRO_MONTHLY_PROMO_CODE : '',
    durationDays,
    durationLabel: calc.durationLabel,
  };
}

export function buildIntroPromoSummary(params: {
  eligible: boolean;
  alreadyRedeemed: boolean;
  reason: string;
}): IntroPromoEligibilitySummary {
  return {
    eligible: params.eligible,
    promoCode: INTRO_MONTHLY_PROMO_CODE,
    discountPercent: INTRO_MONTHLY_DISCOUNT_PERCENT,
    alreadyRedeemed: params.alreadyRedeemed,
    reason: params.reason,
    starter: getPlanPricingKobo('starter', 'monthly', { introPromoEligible: params.eligible }),
    pro: getPlanPricingKobo('pro', 'monthly', { introPromoEligible: params.eligible }),
  };
}

export function generateSubscriptionReference(uid: string, nowMs = Date.now()): string {
  const datePart = new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '');
  const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'USER';
  const randPart = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');
  return `HH-SUB-${datePart}-${cleanUid}-${randPart}`;
}

export function isTerminalPaymentStatus(status: PaymentStatus): boolean {
  return status !== 'pending';
}

const PAYMENT_TRANSITIONS: Record<PaymentStatus, ReadonlyArray<PaymentStatus>> = {
  pending: ['successful', 'failed', 'expired'],
  successful: ['refunded'],
  failed: [],
  expired: [],
  refunded: [],
};

export function canTransitionPaymentStatus(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return PAYMENT_TRANSITIONS[from].includes(to);
}

export function computeSubscriptionExpiryIso(
  billingPeriod: BillingPeriod,
  startsAtIso: string,
): string {
  const startMs = Date.parse(startsAtIso);
  const baseMs = Number.isFinite(startMs) ? startMs : Date.now();
  const durationDays =
    billingPeriod === 'yearly' ? 365 : billingPeriod === 'quarterly' ? 90 : 30;
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
}

export interface SubscriptionRecord {
  uid: string;
  planId: PlanId;
  billingPeriod: BillingPeriod;
  status: SubscriptionStatus;
  environment: 'sandbox';
  liveBillingActive: false;
  lastPaymentRef: string;
  amountKobo: number;
  originalAmountKobo?: number;
  discountAmountKobo?: number;
  renewalAmountKobo?: number;
  introPromoApplied?: boolean;
  introPromoCode?: string;
  introPromoRedeemed?: boolean;
  cancelAtPeriodEnd?: boolean;
  cancelledAt?: string;
  cancellationReason?: string;
  currency: 'NGN';
  startedAt: string;
  expiresAt: string;
  updatedAt?: string;
}

export interface SubscriptionEntitlements {
  effectiveStatus: SubscriptionStatus;
  planId: PlanId | null;
  cancelAtPeriodEnd: boolean;
  canAccessStarterCategories: boolean;
  canAccessProCategories: boolean;
  canAccessSmartProfitEngine: boolean;
  canExportFullReports: boolean;
  canCreateNewSales: boolean;
  canReadExistingOrders: boolean;
  isSandboxOnly: true;
  reason: string;
}

export function evaluateSubscriptionEntitlements(
  subscription: Partial<SubscriptionRecord> | null | undefined,
  nowMs = Date.now(),
): SubscriptionEntitlements {
  const cancelAtPeriodEnd = subscription?.cancelAtPeriodEnd === true;

  if (!subscription || !subscription.status || subscription.status === 'inactive') {
    return {
      effectiveStatus: 'inactive',
      planId: subscription?.planId ?? null,
      cancelAtPeriodEnd: false,
      canAccessStarterCategories: false,
      canAccessProCategories: false,
      canAccessSmartProfitEngine: false,
      canExportFullReports: false,
      canCreateNewSales: false,
      canReadExistingOrders: true,
      isSandboxOnly: true,
      reason: 'No active sandbox subscription verified yet.',
    };
  }

  if (subscription.status === 'pending') {
    return {
      effectiveStatus: 'pending',
      planId: subscription.planId ?? null,
      cancelAtPeriodEnd: false,
      canAccessStarterCategories: false,
      canAccessProCategories: false,
      canAccessSmartProfitEngine: false,
      canExportFullReports: false,
      canCreateNewSales: false,
      canReadExistingOrders: true,
      isSandboxOnly: true,
      reason: 'Subscription payment is pending server verification.',
    };
  }

  if (subscription.status === 'cancelled') {
    return {
      effectiveStatus: 'cancelled',
      planId: subscription.planId ?? null,
      cancelAtPeriodEnd: true,
      canAccessStarterCategories: false,
      canAccessProCategories: false,
      canAccessSmartProfitEngine: false,
      canExportFullReports: false,
      canCreateNewSales: false,
      canReadExistingOrders: true,
      isSandboxOnly: true,
      reason: 'Subscription is cancelled. Existing order records remain readable.',
    };
  }

  const expiresMs = subscription.expiresAt ? Date.parse(subscription.expiresAt) : 0;
  const isExpired =
    subscription.status === 'expired' ||
    (Number.isFinite(expiresMs) && expiresMs > 0 && nowMs > expiresMs);

  if (isExpired) {
    return {
      effectiveStatus: cancelAtPeriodEnd ? 'cancelled' : 'expired',
      planId: subscription.planId ?? null,
      cancelAtPeriodEnd,
      canAccessStarterCategories: false,
      canAccessProCategories: false,
      canAccessSmartProfitEngine: false,
      canExportFullReports: false,
      canCreateNewSales: false,
      canReadExistingOrders: true,
      isSandboxOnly: true,
      reason: cancelAtPeriodEnd
        ? 'Subscription renewal was cancelled and the paid period has ended. Existing orders remain readable.'
        : 'Subscription expired. New eligible sales are paused; existing orders remain readable.',
    };
  }

  const planId: PlanId = subscription.planId === 'pro' ? 'pro' : 'starter';
  return {
    effectiveStatus: 'active',
    planId,
    cancelAtPeriodEnd,
    canAccessStarterCategories: true,
    canAccessProCategories: planId === 'pro',
    canAccessSmartProfitEngine: planId === 'pro',
    canExportFullReports: planId === 'pro',
    canCreateNewSales: true,
    canReadExistingOrders: true,
    isSandboxOnly: true,
    reason: cancelAtPeriodEnd
      ? `Active sandbox ${planId === 'pro' ? 'Pro' : 'Starter'} access continues until the end of the current billing period (renewal cancelled).`
      : planId === 'pro'
        ? 'Active sandbox Pro entitlements verified.'
        : 'Active sandbox Starter entitlements verified (Starter categories only).',
  };
}
