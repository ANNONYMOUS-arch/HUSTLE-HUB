import {
  ALL_DIGITAL_CATEGORIES,
  DEMO_CATALOG_PRODUCTS,
  type AccessTier,
} from '../data/mockCatalog.ts';
import type { PlanId } from '../data/pricing.ts';

export type SubscriptionEligibility = 'starter_and_pro' | 'pro_only';
export type ProductAvailability = 'in_stock' | 'low_stock' | 'out_of_stock';
export type FulfilmentMethod =
  | 'instant_digital'
  | 'qr_activation'
  | 'partner_seat'
  | 'api_allocation';
export type CatalogProductStatus = 'pending_approval' | 'active' | 'draft' | 'rejected';
export type SupplierApprovalStatus = 'pending_review' | 'approved' | 'rejected' | 'suspended';

export interface CatalogProduct {
  productId: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  supplierId: string;
  supplierDisplayName: string;
  supplierCostKobo: number;
  suggestedSellingPriceKobo: number;
  resellerSellingPriceKobo: number;
  platformFeeRateBps: number;
  availability: ProductAvailability;
  subscriptionEligibility: SubscriptionEligibility;
  accessTier: AccessTier;
  fulfilmentMethod: FulfilmentMethod;
  estimatedFulfilmentTime: string;
  status: CatalogProductStatus;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierProfile {
  supplierId: string;
  ownerUid: string;
  businessName: string;
  contactEmail: string;
  contactPhone: string;
  categoriesSupported: string[];
  complianceAttestationAccepted: boolean;
  approvalStatus: SupplierApprovalStatus;
  reviewedByAdminUid: string;
  reviewNotes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicCatalogProduct extends CatalogProduct {
  eligibleForCaller: boolean;
}

export const DEFAULT_PLATFORM_FEE_BPS = 250; // 2.5%

export const ALLOWED_PRODUCT_CATEGORIES: ReadonlySet<string> = new Set(
  ALL_DIGITAL_CATEGORIES.map((c) => c.name),
);

export const DEFERRED_PRODUCT_CATEGORIES: ReadonlySet<string> = new Set(
  ALL_DIGITAL_CATEGORIES.filter((c) => c.code.trim().toLowerCase() === 'deferred').map(
    (c) => c.name,
  ),
);

const DEFERRED_PRODUCT_CATEGORY_KEYS: ReadonlySet<string> = new Set(
  Array.from(DEFERRED_PRODUCT_CATEGORIES, (name) => name.trim().toLowerCase()),
);

export function isCategoryDeferred(category: unknown): boolean {
  if (typeof category !== 'string') {
    return false;
  }
  const normalized = category.trim().replace(/\s+/g, ' ').toLowerCase();
  return DEFERRED_PRODUCT_CATEGORY_KEYS.has(normalized);
}

export const PROHIBITED_PRODUCT_KEYWORDS = [
  'stolen',
  'cracked',
  'hacked',
  'carded',
  'phishing',
  'bypass',
  'fake followers',
  'fake likes',
  'fake views',
  'fake engagement',
  'bot followers',
  'bot likes',
  'bot views',
  'automated bots',
  'guaranteed organic',
  'guaranteed followers',
  'guaranteed growth',
  'spam proxy',
  'residential botnet',
  'malware',
  'warez',
  // M11 Phase 1: Betting, sportsbook, casino, and gambling prohibition
  'betting',
  'sportsbook',
  'sports book',
  'sports betting',
  'casino',
  'gambling',
  'gamble',
  'bookmaker',
  'bookie',
  'lottery',
  'lotto',
  'slot machine',
  'online slots',
  'video slots',
  'roulette',
  'blackjack',
  'poker',
  'jackpot',
  'betting wallet',
  'betting wallet funding',
  'betting funding',
  'betting deposit',
  'betting top-up',
  'betting topup',
  'bet slip',
  'betslip',
  'wager',
  'wagering',
  'parlay',
  'live bet',
  'crash game',
  'aviator bet',
  'virtual bet',
  'virtual sports',
  'bet9ja',
  'sportybet',
  '1xbet',
  'betway',
  'betking',
  'msport',
  'nairabet',
  'betpawa',
  'merrybet',
  'bangbet',
  '22bet',
  'melbet',
  'stake.com',
  'draftkings',
  'fanduel',
] as const;

const PROHIBITED_COLLAPSED_BRANDS = [
  'bet9ja',
  'sportybet',
  '1xbet',
  'betway',
  'betking',
  'msport',
  'nairabet',
  'betpawa',
  'merrybet',
  'bangbet',
  '22bet',
  'melbet',
  'draftkings',
  'fanduel',
  'sportsbook',
  'bettingwallet',
  'sportsbetting',
  'bookmaker',
  'casinowallet',
  'gamblingwallet',
] as const;

const PROHIBITED_REGEX_RULES: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bbots?\b/i, label: 'automated bot services' },
  { pattern: /\bslots?\b/i, label: 'slots/gambling' },
  { pattern: /\bbet(?:ting)?\s*(?:wallet|account|credit|voucher|top[\s-]*up|deposit|slip|odds)\b/i, label: 'betting wallet/funding' },
  { pattern: /\bfund(?:ing)?\s+(?:a\s+|your\s+)?(?:bet(?:ting)?|casino|sports?book|gambling)\b/i, label: 'betting/casino funding' },
  { pattern: /\b(?:online|live|real[\s-]*money|virtual)\s+(?:bet(?:s|ting)?|casino|gambling|slots?)\b/i, label: 'online betting/casino' },
  { pattern: /\bsports?\s*bet(?:s|ting)?\b/i, label: 'sports betting' },
  { pattern: /\bplace\s+(?:a\s+)?bets?\b/i, label: 'bet placement' },
  { pattern: /\b(?:betting|match|live)\s+odds\b/i, label: 'betting odds' },
  { pattern: /\b1\s*x\s*bet\b/i, label: '1xBet' },
];

function normalizeComplianceText(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function foldLeetspeak(text: string): string {
  return text
    .replace(/0/g, 'o')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

function flattenComplianceMetadata(metadata: unknown): string {
  if (metadata === null || metadata === undefined) return '';
  if (typeof metadata === 'string' || typeof metadata === 'number' || typeof metadata === 'boolean') {
    return String(metadata);
  }
  if (Array.isArray(metadata)) {
    return metadata.map((item) => flattenComplianceMetadata(item)).join(' ');
  }
  if (typeof metadata === 'object') {
    return Object.entries(metadata as Record<string, unknown>)
      .map(([k, v]) => `${k} ${flattenComplianceMetadata(v)}`)
      .join(' ');
  }
  return '';
}

export function accessTierToEligibility(tier: AccessTier): SubscriptionEligibility {
  return tier === 'Starter & Pro' ? 'starter_and_pro' : 'pro_only';
}

export function eligibilityToAccessTier(eligibility: SubscriptionEligibility): AccessTier {
  return eligibility === 'starter_and_pro' ? 'Starter & Pro' : 'Pro Only';
}

export function isCategoryProOnly(category: string): boolean {
  return category !== 'Virtual numbers' && category !== 'Mobile airtime and data';
}

export function validateProductCompliance(input: {
  name: string;
  description: string;
  category: string;
  metadata?: unknown;
}): { valid: boolean; reason?: string } {
  const categoryNormalized = normalizeComplianceText(input.category);
  const metadataText = flattenComplianceMetadata(input.metadata);
  const rawCombined = `${input.name} ${input.description} ${categoryNormalized} ${metadataText}`;
  const normalized = normalizeComplianceText(rawCombined);
  const leetNormalized = foldLeetspeak(normalized);
  // Keep digits for brands like 1xbet / bet9ja / 22bet while stripping separators (e.g., b.e.t.9.j.a -> bet9ja)
  const collapsed = normalized.replace(/[^a-z0-9]/g, '');
  const leetCollapsed = foldLeetspeak(collapsed);
  // Also preserve "1" in 1xbet while folding l/i -> 1 variants inside brand checks via regex below
  const oneFoldedCollapsed = collapsed.replace(/[il]/g, '1');

  // Check category & content against prohibited keywords first so betting category submissions get explicit policy rejection
  for (const kw of PROHIBITED_PRODUCT_KEYWORDS) {
    if (normalized.includes(kw) || leetNormalized.includes(kw)) {
      return {
        valid: false,
        reason: `Listing rejected by catalog policy: prohibited term "${kw}" detected. Only legitimate authorised digital services are permitted (betting, sportsbook, casino, and gambling products are prohibited).`,
      };
    }
  }

  for (const brand of PROHIBITED_COLLAPSED_BRANDS) {
    const brandLeet = foldLeetspeak(brand);
    if (
      collapsed.includes(brand) ||
      leetCollapsed.includes(brandLeet) ||
      (brand === '1xbet' && oneFoldedCollapsed.includes('1xbet'))
    ) {
      return {
        valid: false,
        reason: `Listing rejected by catalog policy: prohibited betting/gambling term "${brand}" detected. Only legitimate authorised digital services are permitted.`,
      };
    }
  }

  for (const rule of PROHIBITED_REGEX_RULES) {
    if (rule.pattern.test(normalized) || rule.pattern.test(leetNormalized)) {
      return {
        valid: false,
        reason: `Listing rejected by catalog policy: ${rule.label} are prohibited. Only legitimate authorised digital services are permitted.`,
      };
    }
  }

  if (!ALLOWED_PRODUCT_CATEGORIES.has(input.category)) {
    return {
      valid: false,
      reason: `Unsupported category "${input.category}". Choose one of the 8 approved HUSTLE HUB digital product categories.`,
    };
  }

  return { valid: true };
}

export function calculateKoboUnitEconomics(params: {
  supplierCostKobo: number;
  sellingPriceKobo: number;
  platformFeeRateBps?: number;
}): {
  supplierCostKobo: number;
  sellingPriceKobo: number;
  markupAmountKobo: number;
  feeKobo: number;
  grossMarginKobo: number;
  marginBps: number;
} {
  const cost = Math.max(0, Math.trunc(params.supplierCostKobo));
  const selling = Math.max(0, Math.trunc(params.sellingPriceKobo));
  const feeBps = Math.max(0, Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_PLATFORM_FEE_BPS)));
  const feeKobo = Math.round((selling * feeBps) / 10000);
  const markupAmountKobo = selling - cost;
  const grossMarginKobo = selling - cost - feeKobo;
  const marginBps = selling > 0 ? Math.round((grossMarginKobo * 10000) / selling) : 0;

  return {
    supplierCostKobo: cost,
    sellingPriceKobo: selling,
    markupAmountKobo,
    feeKobo,
    grossMarginKobo,
    marginBps,
  };
}

export function computeResellerPriceKobo(params: {
  supplierCostKobo: number;
  markupPercent: number;
  planId: PlanId;
  overrideNaira?: number;
}): number {
  if (
    params.planId === 'pro' &&
    typeof params.overrideNaira === 'number' &&
    Number.isFinite(params.overrideNaira) &&
    params.overrideNaira >= 0
  ) {
    return Math.round(params.overrideNaira * 100);
  }
  const safeMarkup = Math.max(0, Math.min(500, params.markupPercent));
  return Math.round((params.supplierCostKobo * (100 + safeMarkup)) / 100);
}

const DEMO_DESCRIPTION_BY_ID: Record<string, { desc: string; method: FulfilmentMethod; eta: string; avail: ProductAvailability }> = {
  'prod-01': {
    desc: 'Authorised dedicated business phone number for customer support, onboarding verification, and brand routing.',
    method: 'instant_digital',
    eta: 'Instant (< 30 seconds)',
    avail: 'in_stock',
  },
  'prod-02': {
    desc: 'Direct prepaid mobile airtime top-up and 5GB data bundle across supported regional telecom carriers.',
    method: 'api_allocation',
    eta: 'Instant (< 15 seconds)',
    avail: 'in_stock',
  },
  'prod-03': {
    desc: 'Official team seat for scheduled social publishing, content calendars, and brand analytics.',
    method: 'partner_seat',
    eta: 'Within 5 minutes',
    avail: 'in_stock',
  },
  'prod-04': {
    desc: 'Official publisher-authorised digital gaming credits with transparent region redemption notes.',
    method: 'instant_digital',
    eta: 'Instant PIN delivery',
    avail: 'in_stock',
  },
  'prod-05': {
    desc: 'Authorised digital gift voucher for entertainment, apps, and retail checkout.',
    method: 'instant_digital',
    eta: 'Instant code delivery',
    avail: 'in_stock',
  },
  'prod-06': {
    desc: 'Prepaid 30-day USA travel data eSIM activated via QR profile for remote teams and international travellers.',
    method: 'qr_activation',
    eta: 'Instant QR profile',
    avail: 'in_stock',
  },
  'prod-07': {
    desc: 'Custom-domain business workspace mailbox seat with spam protection and calendar tools.',
    method: 'partner_seat',
    eta: 'Within 10 minutes',
    avail: 'low_stock',
  },
  'prod-08': {
    desc: 'Commercial static IP QA endpoint for website localization testing, uptime checks, and secure corporate gateways.',
    method: 'api_allocation',
    eta: 'Within 5 minutes',
    avail: 'in_stock',
  },
  'prod-09': {
    desc: 'Demo Data: Sample Call of Duty Mobile (CODM) CP Top-Up listing for sandbox storefront & analytics testing. Denominations, wholesale rates, and fulfilment require an admin-approved gaming supplier before live launch.',
    method: 'instant_digital',
    eta: 'Demo Sandbox Only',
    avail: 'in_stock',
  },
};

export const CANONICAL_DEMO_PRODUCTS: CatalogProduct[] = DEMO_CATALOG_PRODUCTS.map((item) => {
  const extra = DEMO_DESCRIPTION_BY_ID[item.id] ?? {
    desc: `${item.deliveryType} (${item.licenseType})`,
    method: 'instant_digital' as FulfilmentMethod,
    eta: 'Instant',
    avail: 'in_stock' as ProductAvailability,
  };
  const eligibility = accessTierToEligibility(item.accessTier);
  return {
    productId: item.id,
    name: item.title,
    description: extra.desc,
    category: item.category,
    imageUrl: '',
    supplierId: `demo-sup-${item.id}`,
    supplierDisplayName: item.vendor,
    supplierCostKobo: Math.round(item.wholesaleNaira * 100),
    suggestedSellingPriceKobo: Math.round(item.suggestedRetailNaira * 100),
    resellerSellingPriceKobo: Math.round(item.suggestedRetailNaira * 100),
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    availability: extra.avail,
    subscriptionEligibility: eligibility,
    accessTier: item.accessTier,
    fulfilmentMethod: extra.method,
    estimatedFulfilmentTime: extra.eta,
    status: item.status === 'Active' ? 'active' : 'active',
    isDemoData: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
});

export function sanitizeCatalogProductForReseller(
  raw: Record<string, unknown>,
  productId: string,
): CatalogProduct {
  const category = String(raw.category ?? 'Virtual numbers');
  const proOnly =
    raw.subscriptionEligibility === 'pro_only' ||
    isCategoryProOnly(category);
  const eligibility: SubscriptionEligibility = proOnly ? 'pro_only' : 'starter_and_pro';
  const supplierCostKobo = Math.max(0, Math.trunc(Number(raw.supplierCostKobo ?? 0)));
  const suggestedSellingPriceKobo = Math.max(
    supplierCostKobo,
    Math.trunc(Number(raw.suggestedSellingPriceKobo ?? supplierCostKobo)),
  );

  // Strip any confidential supplier contact/API/bank fields if present in raw doc
  return {
    productId,
    name: String(raw.name ?? 'Digital Product'),
    description: String(raw.description ?? ''),
    category,
    imageUrl: String(raw.imageUrl ?? ''),
    supplierId: String(raw.supplierId ?? ''),
    supplierDisplayName: String(raw.supplierDisplayName ?? 'Approved Partner'),
    supplierCostKobo,
    suggestedSellingPriceKobo,
    resellerSellingPriceKobo: suggestedSellingPriceKobo,
    platformFeeRateBps: Math.trunc(Number(raw.platformFeeRateBps ?? DEFAULT_PLATFORM_FEE_BPS)),
    availability: (raw.availability as ProductAvailability) || 'in_stock',
    subscriptionEligibility: eligibility,
    accessTier: eligibilityToAccessTier(eligibility),
    fulfilmentMethod: (raw.fulfilmentMethod as FulfilmentMethod) || 'instant_digital',
    estimatedFulfilmentTime: String(raw.estimatedFulfilmentTime ?? 'Instant'),
    status: (raw.status as CatalogProductStatus) || 'pending_approval',
    isDemoData: Boolean(raw.isDemoData),
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
  };
}

export interface AssistantProductRecommendation {
  product: CatalogProduct;
  eligibleForPlan: boolean;
  lockedByPlan: boolean;
  recommendedSellingPriceKobo: number;
  estimatedFeeKobo: number;
  estimatedGrossMarginKobo: number;
  marginPercent: number;
}

export function buildProductAssistantRecommendations(params: {
  planId: PlanId;
  catalog: CatalogProduct[];
  markupPercent: number;
  priceOverrides?: Record<string, number>;
}): AssistantProductRecommendation[] {
  return params.catalog
    .filter((p) => p.status === 'active')
    .map((product) => {
      const eligibleForPlan =
        params.planId === 'pro' || product.subscriptionEligibility === 'starter_and_pro';
      const sellingKobo = computeResellerPriceKobo({
        supplierCostKobo: product.supplierCostKobo,
        markupPercent: params.markupPercent,
        planId: params.planId,
        overrideNaira: params.priceOverrides?.[product.productId],
      });
      const econ = calculateKoboUnitEconomics({
        supplierCostKobo: product.supplierCostKobo,
        sellingPriceKobo: sellingKobo,
        platformFeeRateBps: product.platformFeeRateBps,
      });

      return {
        product,
        eligibleForPlan,
        lockedByPlan: !eligibleForPlan,
        recommendedSellingPriceKobo: econ.sellingPriceKobo,
        estimatedFeeKobo: econ.feeKobo,
        estimatedGrossMarginKobo: econ.grossMarginKobo,
        marginPercent: Math.round(econ.marginBps / 10) / 10,
      };
    });
}
