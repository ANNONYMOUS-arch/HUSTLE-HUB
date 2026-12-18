export type BillingPeriod = 'monthly' | 'quarterly' | 'yearly';
export type PlanId = 'starter' | 'pro';

export interface BillingPeriodOption {
  id: BillingPeriod;
  label: string;
  shortLabel: string;
  durationLabel: string;
  badgeText: string | null;
  monthsIncluded: number;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  positioning: string;
  monthlyPriceNaira: number;
  badgeText?: string;
  featuresPrefix?: string;
  features: string[];
  ctaLabel: string;
}

export interface CalculatedPlanPricing {
  planId: PlanId;
  billingPeriod: BillingPeriod;
  totalPayableNaira: number;
  regularTotalNaira: number;
  savingsNaira: number;
  durationLabel: string;
  formattedTotal: string;
  formattedRegularTotal: string;
  formattedSavings: string;
  savingsNote: string | null;
}

export const STARTER_MONTHLY_PRICE_NAIRA = 5000;
export const PRO_MONTHLY_PRICE_NAIRA = 18000;

export const BILLING_PERIOD_OPTIONS: BillingPeriodOption[] = [
  {
    id: 'monthly',
    label: 'Monthly',
    shortLabel: 'Monthly',
    durationLabel: '1 Month',
    badgeText: null,
    monthsIncluded: 1,
  },
  {
    id: 'quarterly',
    label: '3 Months — Save 10%',
    shortLabel: '3 Months',
    durationLabel: '3 Months',
    badgeText: 'Save 10%',
    monthsIncluded: 3,
  },
  {
    id: 'yearly',
    label: 'Yearly — 2 Months Free',
    shortLabel: 'Yearly',
    durationLabel: '12 Months',
    badgeText: '2 Months Free',
    monthsIncluded: 12,
  },
];

export const PLAN_DEFINITIONS: Record<PlanId, PlanDefinition> = {
  starter: {
    id: 'starter',
    name: 'STARTER',
    positioning: 'Everything you need to start selling digital products.',
    monthlyPriceNaira: STARTER_MONTHLY_PRICE_NAIRA,
    features: [
      'Virtual numbers.',
      'Mobile airtime and data.',
      'Personalised online store.',
      'Store link.',
      'Product pricing and profit margins.',
      'Order management.',
      'Sales dashboard.',
    ],
    ctaLabel: 'Open Starter Store',
  },
  pro: {
    id: 'pro',
    name: 'PRO',
    badgeText: 'MOST POPULAR',
    positioning: 'More products, more opportunities, and smarter business management.',
    monthlyPriceNaira: PRO_MONTHLY_PRICE_NAIRA,
    featuresPrefix: 'Everything in Starter, plus:',
    features: [
      'Social media services.',
      'Gaming products and top-ups.',
      'Digital gift cards.',
      'USA eSIM services.',
      'Email services.',
      'Proxy services.',
      'Smart Profit Engine.',
      'Advanced business analytics.',
    ],
    ctaLabel: 'Open Pro Store',
  },
};

export function formatNairaCurrency(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function calculatePlanPricing(
  planId: PlanId,
  billingPeriod: BillingPeriod,
): CalculatedPlanPricing {
  const plan = PLAN_DEFINITIONS[planId];
  const monthly = plan.monthlyPriceNaira;

  if (billingPeriod === 'monthly') {
    return {
      planId,
      billingPeriod,
      totalPayableNaira: monthly,
      regularTotalNaira: monthly,
      savingsNaira: 0,
      durationLabel: '1 Month',
      formattedTotal: formatNairaCurrency(monthly),
      formattedRegularTotal: formatNairaCurrency(monthly),
      formattedSavings: formatNairaCurrency(0),
      savingsNote: null,
    };
  }

  if (billingPeriod === 'quarterly') {
    const regularTotal = monthly * 3;
    const totalPayable = Math.round(regularTotal * 0.9);
    const savings = regularTotal - totalPayable;
    return {
      planId,
      billingPeriod,
      totalPayableNaira: totalPayable,
      regularTotalNaira: regularTotal,
      savingsNaira: savings,
      durationLabel: '3 Months',
      formattedTotal: formatNairaCurrency(totalPayable),
      formattedRegularTotal: formatNairaCurrency(regularTotal),
      formattedSavings: formatNairaCurrency(savings),
      savingsNote: `Save 10% (${formatNairaCurrency(savings)} off)`,
    };
  }

  // Yearly — 2 Months Free (10x monthly price for 12 months access)
  const regularTotal = monthly * 12;
  const totalPayable = monthly * 10;
  const savings = regularTotal - totalPayable;
  return {
    planId,
    billingPeriod,
    totalPayableNaira: totalPayable,
    regularTotalNaira: regularTotal,
    savingsNaira: savings,
    durationLabel: '12 Months',
    formattedTotal: formatNairaCurrency(totalPayable),
    formattedRegularTotal: formatNairaCurrency(regularTotal),
    formattedSavings: formatNairaCurrency(savings),
    savingsNote: `2 Months Free (Save ${formatNairaCurrency(savings)})`,
  };
}
