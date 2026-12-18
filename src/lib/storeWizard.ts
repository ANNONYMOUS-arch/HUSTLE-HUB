import { DEMO_CATALOG_PRODUCTS, type AccessTier, type DemoCatalogProduct } from '../data/mockCatalog.ts';
import type { BillingPeriod, PlanId } from '../data/pricing.ts';

export type StoreThemeMode = 'light' | 'dark';

export type StorePaletteId =
  | 'amber-noir'
  | 'emerald-mint'
  | 'cobalt-slate'
  | 'terracotta-ivory'
  | 'monochrome';

export type StoreTypographyStyle = 'modern-sans' | 'editorial-serif' | 'bold-grotesque';

export interface StorePaletteDefinition {
  id: StorePaletteId;
  name: string;
  accentHex: string;
  accentTextHex: string;
  lightSurfaceHex: string;
  lightCardHex: string;
  lightTextHex: string;
  lightMutedHex: string;
  lightBorderHex: string;
  darkSurfaceHex: string;
  darkCardHex: string;
  darkTextHex: string;
  darkMutedHex: string;
  darkBorderHex: string;
}

export const STORE_PALETTES: StorePaletteDefinition[] = [
  {
    id: 'amber-noir',
    name: 'Amber Noir',
    accentHex: '#FDE047',
    accentTextHex: '#0D0F12',
    lightSurfaceHex: '#F8F8F6',
    lightCardHex: '#FFFFFF',
    lightTextHex: '#0D0F12',
    lightMutedHex: '#525866',
    lightBorderHex: '#E5E5E0',
    darkSurfaceHex: '#0D0F12',
    darkCardHex: '#171A21',
    darkTextHex: '#F9FAFB',
    darkMutedHex: '#9CA3AF',
    darkBorderHex: '#262B35',
  },
  {
    id: 'emerald-mint',
    name: 'Emerald Commerce',
    accentHex: '#10B981',
    accentTextHex: '#FFFFFF',
    lightSurfaceHex: '#F4FAF7',
    lightCardHex: '#FFFFFF',
    lightTextHex: '#0B1F17',
    lightMutedHex: '#476357',
    lightBorderHex: '#D5EBE1',
    darkSurfaceHex: '#071712',
    darkCardHex: '#0E241C',
    darkTextHex: '#ECFDF5',
    darkMutedHex: '#9CAFA6',
    darkBorderHex: '#1B3D30',
  },
  {
    id: 'cobalt-slate',
    name: 'Cobalt Slate',
    accentHex: '#2563EB',
    accentTextHex: '#FFFFFF',
    lightSurfaceHex: '#F4F7FB',
    lightCardHex: '#FFFFFF',
    lightTextHex: '#0F172A',
    lightMutedHex: '#475569',
    lightBorderHex: '#DCE5F2',
    darkSurfaceHex: '#0B1120',
    darkCardHex: '#131C31',
    darkTextHex: '#F8FAFC',
    darkMutedHex: '#94A3B8',
    darkBorderHex: '#23304C',
  },
  {
    id: 'terracotta-ivory',
    name: 'Copper Ivory',
    accentHex: '#C2410C',
    accentTextHex: '#FFFFFF',
    lightSurfaceHex: '#FAF7F4',
    lightCardHex: '#FFFFFF',
    lightTextHex: '#1C1410',
    lightMutedHex: '#665348',
    lightBorderHex: '#E9DDD5',
    darkSurfaceHex: '#171210',
    darkCardHex: '#221B17',
    darkTextHex: '#FAF7F4',
    darkMutedHex: '#BBA89E',
    darkBorderHex: '#352A24',
  },
  {
    id: 'monochrome',
    name: 'Monochrome Studio',
    accentHex: '#18181B',
    accentTextHex: '#FFFFFF',
    lightSurfaceHex: '#F6F6F7',
    lightCardHex: '#FFFFFF',
    lightTextHex: '#111113',
    lightMutedHex: '#52525B',
    lightBorderHex: '#E4E4E7',
    darkSurfaceHex: '#09090B',
    darkCardHex: '#141417',
    darkTextHex: '#FAFAFA',
    darkMutedHex: '#A1A1AA',
    darkBorderHex: '#27272A',
  },
];

export const STORE_TYPOGRAPHY_OPTIONS: Array<{
  id: StoreTypographyStyle;
  label: string;
  previewDescription: string;
  headingClass: string;
}> = [
  {
    id: 'modern-sans',
    label: 'Modern Sans',
    previewDescription: 'Clean geometric storefront lettering',
    headingClass: 'font-sans tracking-tight font-bold',
  },
  {
    id: 'editorial-serif',
    label: 'Editorial Serif',
    previewDescription: 'Classic boutique title styling',
    headingClass: 'font-serif tracking-normal font-bold',
  },
  {
    id: 'bold-grotesque',
    label: 'Bold Grotesque',
    previewDescription: 'High-impact commerce headline',
    headingClass: 'font-heading tracking-tight font-extrabold',
  },
];

export const MARKUP_PRESETS = [25, 50, 75, 100] as const;

export const WIZARD_STEPS = [
  { step: 1, title: 'Name Store', shortTitle: 'Name' },
  { step: 2, title: 'Appearance', shortTitle: 'Design' },
  { step: 3, title: 'Markup', shortTitle: 'Markup' },
  { step: 4, title: 'Products', shortTitle: 'Catalog' },
  { step: 5, title: 'Preview', shortTitle: 'Preview' },
  { step: 6, title: 'Choose Plan', shortTitle: 'Plan' },
  { step: 7, title: 'Activation', shortTitle: 'Launch' },
] as const;

export interface StoreDraftState {
  storeId: string;
  ownerUid: string;
  storeName: string;
  storeSlug: string;
  description: string;
  themeMode: StoreThemeMode;
  paletteId: StorePaletteId;
  typographyStyle: StoreTypographyStyle;
  logoDataUrl: string;
  logoFileName: string;
  contactEmail: string;
  contactPhone: string;
  defaultMarkupPercent: number;
  productPriceOverrides: Record<string, number>;
  selectedProductIds: string[];
  intendedPlanId: PlanId;
  intendedBillingPeriod: BillingPeriod;
  wizardStep: number;
  status: 'draft_private';
  published: false;
  subscriptionActivated: false;
}

export interface MarkupCalculationResult {
  supplierCostNaira: number;
  markupPercent: number;
  markupAmountNaira: number;
  customerSellingPriceNaira: number;
  estimatedFeePercent: number;
  estimatedFeeNaira: number;
  estimatedGatewayFeeNaira: number;
  estimatedTotalFeeNaira: number;
  estimatedGrossMarginNaira: number;
  estimatedGrossMarginPercent: number;
  estimatedNetMarginAfterGatewayNaira: number;
  estimatedNetMarginAfterGatewayPercent: number;
}

export interface StoreReadinessCheck {
  id: string;
  label: string;
  complete: boolean;
  step: number;
}

export interface StoreReadinessSummary {
  scorePercent: number;
  completedCount: number;
  totalChecks: number;
  checks: StoreReadinessCheck[];
}

export const DEFAULT_PLATFORM_FEE_PERCENT = 2.5;

export function createInitialStoreDraft(params: {
  uid: string;
  email?: string | null;
  fullName?: string | null;
  intendedPlanId?: PlanId;
  intendedBillingPeriod?: BillingPeriod;
}): StoreDraftState {
  const starterDefaultIds = DEMO_CATALOG_PRODUCTS.filter(
    (p) => p.accessTier === 'Starter & Pro',
  ).map((p) => p.id);

  return {
    storeId: params.uid,
    ownerUid: params.uid,
    storeName: '',
    storeSlug: '',
    description: '',
    themeMode: 'light',
    paletteId: 'amber-noir',
    typographyStyle: 'bold-grotesque',
    logoDataUrl: '',
    logoFileName: '',
    contactEmail: params.email ?? '',
    contactPhone: '',
    defaultMarkupPercent: 50,
    productPriceOverrides: {},
    selectedProductIds: starterDefaultIds,
    intendedPlanId: params.intendedPlanId ?? 'starter',
    intendedBillingPeriod: params.intendedBillingPeriod ?? 'monthly',
    wizardStep: 1,
    status: 'draft_private',
    published: false,
    subscriptionActivated: false,
  };
}

export function isProductEligibleForPlan(accessTier: AccessTier, planId: PlanId): boolean {
  if (planId === 'pro') {
    return true;
  }
  return accessTier === 'Starter & Pro';
}

export function getEligibleProductsForPlan(planId: PlanId): DemoCatalogProduct[] {
  return DEMO_CATALOG_PRODUCTS.filter((product) =>
    isProductEligibleForPlan(product.accessTier, planId),
  );
}

export function calculateMarkupPricing(input: {
  supplierCostNaira: number;
  markupPercent: number;
  estimatedFeePercent?: number;
  customSellingPriceNaira?: number;
}): MarkupCalculationResult {
  const supplierCostNaira = Math.max(0, Number.isFinite(input.supplierCostNaira) ? input.supplierCostNaira : 0);
  const feePct = Math.max(
    0,
    Math.min(
      50,
      Number.isFinite(input.estimatedFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT)
        ? (input.estimatedFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT)
        : DEFAULT_PLATFORM_FEE_PERCENT,
    ),
  );

  let customerSellingPriceNaira: number;
  let markupPercent: number;

  if (
    typeof input.customSellingPriceNaira === 'number' &&
    Number.isFinite(input.customSellingPriceNaira) &&
    input.customSellingPriceNaira >= 0
  ) {
    customerSellingPriceNaira = Math.round(input.customSellingPriceNaira);
    markupPercent =
      supplierCostNaira > 0
        ? Math.round(((customerSellingPriceNaira - supplierCostNaira) / supplierCostNaira) * 1000) / 10
        : 0;
  } else {
    markupPercent = Math.max(0, Math.min(500, Number.isFinite(input.markupPercent) ? input.markupPercent : 0));
    customerSellingPriceNaira = Math.round(supplierCostNaira * (1 + markupPercent / 100));
  }

  const markupAmountNaira = customerSellingPriceNaira - supplierCostNaira;
  const estimatedFeeNaira = Math.round(customerSellingPriceNaira * (feePct / 100));
  const rawGatewayFee =
    customerSellingPriceNaira > 0
      ? Math.min(
          2000,
          Math.round(customerSellingPriceNaira * 0.015) + (customerSellingPriceNaira >= 2500 ? 100 : 0),
        )
      : 0;
  const estimatedGatewayFeeNaira = rawGatewayFee;
  const estimatedTotalFeeNaira = estimatedFeeNaira + estimatedGatewayFeeNaira;
  const estimatedGrossMarginNaira = markupAmountNaira - estimatedFeeNaira;
  const estimatedGrossMarginPercent =
    customerSellingPriceNaira > 0
      ? Math.round((estimatedGrossMarginNaira / customerSellingPriceNaira) * 1000) / 10
      : 0;
  const estimatedNetMarginAfterGatewayNaira = markupAmountNaira - estimatedTotalFeeNaira;
  const estimatedNetMarginAfterGatewayPercent =
    customerSellingPriceNaira > 0
      ? Math.round((estimatedNetMarginAfterGatewayNaira / customerSellingPriceNaira) * 1000) / 10
      : 0;

  return {
    supplierCostNaira,
    markupPercent,
    markupAmountNaira,
    customerSellingPriceNaira,
    estimatedFeePercent: feePct,
    estimatedFeeNaira,
    estimatedGatewayFeeNaira,
    estimatedTotalFeeNaira,
    estimatedGrossMarginNaira,
    estimatedGrossMarginPercent,
    estimatedNetMarginAfterGatewayNaira,
    estimatedNetMarginAfterGatewayPercent,
  };
}

export function getEffectiveProductSellingPrice(
  product: DemoCatalogProduct,
  draft: Pick<StoreDraftState, 'intendedPlanId' | 'defaultMarkupPercent' | 'productPriceOverrides'>,
): MarkupCalculationResult {
  const overridePrice =
    draft.intendedPlanId === 'pro' ? draft.productPriceOverrides[product.id] : undefined;

  return calculateMarkupPricing({
    supplierCostNaira: product.wholesaleNaira,
    markupPercent: draft.defaultMarkupPercent,
    customSellingPriceNaira: overridePrice,
  });
}

export function calculateStoreReadiness(
  draft: StoreDraftState,
  emailVerified: boolean,
): StoreReadinessSummary {
  const eligibleIds = new Set(getEligibleProductsForPlan(draft.intendedPlanId).map((p) => p.id));
  const selectedEligibleCount = draft.selectedProductIds.filter((id) => eligibleIds.has(id)).length;

  const checks: StoreReadinessCheck[] = [
    {
      id: 'email-verified',
      label: 'Email address verified',
      complete: emailVerified,
      step: 1,
    },
    {
      id: 'store-identity',
      label: 'Store name & unique slug configured',
      complete: draft.storeName.trim().length >= 2 && draft.storeSlug.trim().length >= 2,
      step: 1,
    },
    {
      id: 'store-description',
      label: 'Business description added',
      complete: draft.description.trim().length >= 10,
      step: 1,
    },
    {
      id: 'store-appearance',
      label: 'Theme, colour palette & typography selected',
      complete: Boolean(draft.themeMode && draft.paletteId && draft.typographyStyle),
      step: 2,
    },
    {
      id: 'markup-configured',
      label: 'Pricing markup configured',
      complete: draft.defaultMarkupPercent >= 1 && draft.defaultMarkupPercent <= 500,
      step: 3,
    },
    {
      id: 'products-selected',
      label: 'At least 1 eligible product chosen',
      complete: selectedEligibleCount > 0,
      step: 4,
    },
    {
      id: 'plan-selected',
      label: 'Starter or Pro plan intent saved',
      complete: draft.intendedPlanId === 'starter' || draft.intendedPlanId === 'pro',
      step: 6,
    },
  ];

  const completedCount = checks.filter((c) => c.complete).length;
  const totalChecks = checks.length;
  const scorePercent = Math.round((completedCount / totalChecks) * 100);

  return {
    scorePercent,
    completedCount,
    totalChecks,
    checks,
  };
}

export function validateWizardStep(
  step: number,
  draft: StoreDraftState,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (draft.storeName.trim().length < 2) {
      errors.storeName = 'Enter a store name with at least 2 characters.';
    } else if (draft.storeName.trim().length > 80) {
      errors.storeName = 'Store name must be 80 characters or fewer.';
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.storeSlug) || draft.storeSlug.length < 2) {
      errors.storeSlug = 'Use a valid URL slug (at least 2 lowercase letters or numbers).';
    }

    if (draft.description.trim().length < 10) {
      errors.description = 'Add a short business description (at least 10 characters).';
    } else if (draft.description.trim().length > 500) {
      errors.description = 'Description must be 500 characters or fewer.';
    }
  }

  if (step === 3) {
    if (
      !Number.isFinite(draft.defaultMarkupPercent) ||
      draft.defaultMarkupPercent < 1 ||
      draft.defaultMarkupPercent > 500
    ) {
      errors.defaultMarkupPercent = 'Enter a markup percentage between 1% and 500%.';
    }
  }

  if (step === 4) {
    const eligibleIds = new Set(getEligibleProductsForPlan(draft.intendedPlanId).map((p) => p.id));
    const count = draft.selectedProductIds.filter((id) => eligibleIds.has(id)).length;
    if (count === 0) {
      errors.selectedProductIds = 'Select at least one eligible product for your private storefront preview.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function getPaletteDefinition(paletteId: StorePaletteId): StorePaletteDefinition {
  return STORE_PALETTES.find((p) => p.id === paletteId) ?? STORE_PALETTES[0];
}
