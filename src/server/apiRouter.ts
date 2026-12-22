import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ApiHttpError, type RawBodyRequest } from './app.ts';
import {
  createDefaultTokenVerifier,
  createRequireFirebaseAuth,
  loadFirebaseAppletConfig,
  requireVerifiedEmail,
  type VerifyTokenFn,
} from './firebaseAuth.ts';
import { createFirestoreRestClient, type FirestoreClient, type FirestoreCommitWrite } from './firestoreRest.ts';
import {
  executeSupplierSuspensionCascade,
  loadSuspendedSupplierIds,
  queryAllDocsPaginated,
} from './supplierSuspension.ts';
import {
  buildSandboxPaymentInstructions,
  computeServerVerificationProof,
  isSandboxPaymentMode,
  verifyPaystackWebhookSignature,
} from './paystackSandbox.ts';
import {
  buildIntroPromoSummary,
  canTransitionPaymentStatus,
  computeSubscriptionExpiryIso,
  evaluateSubscriptionEntitlements,
  generateSubscriptionReference,
  getPlanPricingKobo,
  INTRO_MONTHLY_PROMO_CODE,
  normalizeEmailForPromo,
  PAYMENT_PROVIDER_COMPARISON,
  type PaymentChannel,
  type PaymentStatus,
  type SubscriptionRecord,
} from '../lib/payments.ts';
import { DEMO_CATALOG_PRODUCTS } from '../data/mockCatalog.ts';
import {
  buildProductAssistantRecommendations,
  CANONICAL_DEMO_PRODUCTS,
  computeResellerPriceKobo,
  DEFAULT_PLATFORM_FEE_BPS,
  isCategoryProOnly,
  sanitizeCatalogProductForReseller,
  validateProductCompliance,
  type CatalogProduct,
} from '../lib/catalog.ts';
import {
  canTransitionOrderStatus,
  computeOrderFinancialSnapshotKobo,
  generateOrderId,
  generateRefundId,
  InsufficientSellingMarginError,
  isOrderEligibleForRefund,
  summarizeResellerOrdersKobo,
  type FulfilmentStatus,
  type OrderFinancialSnapshotKobo,
  type OrderPaymentStatus,
  type OrderRecord,
  type OrderStatus,
  type VirtualNumberOrderSelection,
} from '../lib/orders.ts';
import {
  buildAdminAdjustmentLedgerTransaction,
  buildOrderPaymentLedgerTransaction,
  buildOrderRefundReversalLedgerTransaction,
  buildOrderSettlementLedgerTransaction,
  buildWithdrawalCompleteLedgerTransaction,
  buildWithdrawalReleaseLedgerTransaction,
  buildWithdrawalReserveLedgerTransaction,
  computeMonthlyStatementFromLedger,
  computeProductEarningsBreakdown,
  computeWalletSummaryFromLedger,
  filterLedgerTransactions,
  getMonthKeyFromIso,
  reconcileResellerLedger,
  type LedgerFilterCategory,
  type LedgerTransactionRecord,
} from '../lib/ledger.ts';
import {
  canTransitionWithdrawalStatus,
  computeWithdrawalBreakdownKobo,
  DEFAULT_WITHDRAWAL_POLICY,
  evaluateWithdrawalEligibility,
  generateWithdrawalId,
  isActiveWithdrawalStatus,
  maskBankAccountNumber,
  SANDBOX_NIGERIAN_BANKS,
  validateNigerianNuban,
  validateWithdrawalPinFormat,
  type BankAccountRecord,
  type WithdrawalRecord,
  type WithdrawalStatus,
} from '../lib/withdrawals.ts';
import {
  computeBankAccountFingerprint,
  hashWithdrawalPin,
  verifyWithdrawalPinHash,
} from './withdrawalSecurity.ts';
import {
  buildCustomerKey,
  buildTrackingDestinationPath,
  DEFAULT_REFERRAL_CONFIG,
  deriveStoreCustomersFromOrders,
  isStoreNoticeCurrentlyActive,
  validateReferralQualification,
  validateStoreNoticeContent,
  type CustomerOverrideRecord,
  type ReferralConfigRecord,
  type ReferralRecord,
  type StoreNoticeRecord,
  type TrackingLinkRecord,
  type TrackingVisitRecord,
} from '../lib/marketing.ts';
import {
  computeTrackingVisitDedupeId,
  generateReferralCode,
  generateSecureTrackingToken,
} from './marketingSecurity.ts';
import { sanitizeStoreSlug } from '../lib/validation.ts';
import { getEligibleProductsForPlan, isProductEligibleForPlan, type StoreDraftState } from '../lib/storeWizard.ts';
import {
  buildAnalyticsCsvExport,
  buildBusinessAnalyticsReport,
  buildSmartProfitEngineReport,
  isPaidActiveOrder,
  isVisitWithinUtcDateRange,
  resolveAnalyticsDateRange,
  type AnalyticsFilterInput,
} from '../lib/analytics.ts';
import {
  calculateSmartProfitOptionAKobo,
  computeCustomTargetMarginScenario,
  DEFAULT_OPTION_A_PLATFORM_FEE_BPS,
} from '../lib/profitEngine.ts';
import {
  VIRTUAL_NUMBER_REGIONS,
  type VirtualNumberRegion,
} from '../data/virtualNumberCountries.ts';
import {
  buildVirtualNumberDirectoryList,
  computeVirtualNumberPricingBreakdown,
  filterAndPaginateVirtualNumberCountries,
  getVirtualNumberCountryByIso,
  type VirtualNumberAvailabilityStatus,
  type VirtualNumberServiceCode,
  type VirtualNumberType,
} from '../lib/virtualNumbers.ts';
import {
  createVirtualNumberSupplierAdapter,
  VirtualNumberSupplierError,
  type VirtualNumberSupplierAdapter,
} from './virtualNumbersSupplier.ts';

export interface CreateApiV1RouterOptions {
  nodeEnv?: string;
  firebaseProjectId?: string;
  webhookSecret?: string;
  verifyToken?: VerifyTokenFn;
  firestoreClient?: FirestoreClient;
  virtualNumberAdapter?: VirtualNumberSupplierAdapter;
}

const registerProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  acceptedTerms: z.literal(true),
  intendedPlanId: z.enum(['starter', 'pro']).optional(),
  intendedBillingPeriod: z.enum(['monthly', 'quarterly', 'yearly']).optional(),
});

const storeDraftSchema = z.object({
  storeName: z.string().trim().max(80),
  storeSlug: z.string().trim().max(48),
  description: z.string().trim().max(500),
  themeMode: z.enum(['light', 'dark']),
  paletteId: z.enum(['amber-noir', 'emerald-mint', 'cobalt-slate', 'terracotta-ivory', 'monochrome']),
  typographyStyle: z.enum(['modern-sans', 'editorial-serif', 'bold-grotesque']),
  logoDataUrl: z.string().max(200000),
  logoFileName: z.string().max(120),
  contactEmail: z.string().trim().max(254),
  contactPhone: z.string().trim().max(32),
  defaultMarkupPercent: z.number().min(0).max(500),
  productPriceOverrides: z.record(z.string(), z.number().min(0).max(10000000)).default({}),
  selectedProductIds: z.array(z.string().max(64)).max(50),
  intendedPlanId: z.enum(['starter', 'pro']),
  intendedBillingPeriod: z.enum(['monthly', 'quarterly', 'yearly']),
  wizardStep: z.number().int().min(1).max(7),
  completeWizard: z.boolean().optional(),
});

const initiatePaymentSchema = z.object({
  planId: z.enum(['starter', 'pro']),
  billingPeriod: z.enum(['monthly', 'quarterly', 'yearly']),
  channel: z.enum(['bank_transfer', 'card']).default('bank_transfer'),
  idempotencyKey: z.string().trim().min(6).max(80).optional(),
});

const verifyPaymentSchema = z.object({
  reference: z.string().trim().min(8).max(80),
  simulatedOutcome: z.enum(['success', 'failed', 'expired']).default('success'),
});

const entitlementSaleCheckSchema = z.object({
  productId: z.string().trim().min(1).max(64),
});

const supplierRegisterSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email().max(254),
  contactPhone: z.string().trim().min(5).max(32),
  categoriesSupported: z.array(z.string().trim().min(2).max(64)).min(1).max(8),
  complianceAttestationAccepted: z.literal(true),
});

const supplierProductCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(600),
  category: z.string().trim().min(2).max(64),
  imageUrl: z.string().trim().max(500).default(''),
  supplierCostKobo: z.number().int().min(100).max(1000000000),
  suggestedSellingPriceKobo: z.number().int().min(100).max(1000000000),
  availability: z.enum(['in_stock', 'low_stock', 'out_of_stock']).default('in_stock'),
  fulfilmentMethod: z
    .enum(['instant_digital', 'qr_activation', 'partner_seat', 'api_allocation'])
    .default('instant_digital'),
  estimatedFulfilmentTime: z.string().trim().min(2).max(64).default('Within 5 minutes'),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const adminSupplierReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'suspended']),
  reviewNotes: z.string().trim().max(500).default(''),
});

const adminProductReviewSchema = z.object({
  decision: z.enum(['active', 'rejected']),
  reviewNotes: z.string().trim().max(500).default(''),
});

const virtualNumberSelectionInputSchema = z.object({
  isoCode: z.string().trim().length(2),
  serviceCode: z.enum([
    'whatsapp_business',
    'telegram',
    'sms_verification',
    'voice_business',
    'ecommerce_otp',
  ]),
  numberType: z.enum(['local', 'mobile', 'toll_free', 'otp_verification']).optional(),
});

const createOrderCheckoutSchema = z.object({
  storeId: z.string().trim().min(1).max(128).optional(),
  productId: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(50).default(1),
  customerName: z.string().trim().min(1).max(120).optional(),
  trackingToken: z.string().trim().max(80).optional(),
  referralCode: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  virtualNumberSelection: virtualNumberSelectionInputSchema.optional(),
});

const verifyOrderPaymentSchema = z.object({
  simulatedOutcome: z.enum(['paid', 'failed']).default('paid'),
});

const transitionOrderSchema = z.object({
  targetStatus: z.enum(['processing', 'fulfilled', 'completed', 'failed']),
  fulfilmentNote: z.string().trim().max(300).optional(),
});

const createRefundRequestSchema = z.object({
  refundReason: z.string().trim().min(5).max(500),
});

const adminRefundReviewSchema = z.object({
  decision: z.enum(['approved_recorded', 'rejected']),
  reviewNotes: z.string().trim().max(500).default(''),
});

const adminLedgerAdjustmentSchema = z.object({
  resellerId: z.string().trim().min(1).max(128),
  direction: z.enum(['credit', 'debit']),
  amountKobo: z.number().int().min(100).max(500000000),
  reason: z.string().trim().min(5).max(300),
  reversalOfTransactionId: z.string().trim().max(128).optional(),
});

const upsertBankAccountSchema = z.object({
  bankCode: z.string().trim().min(2).max(16),
  accountNumber: z.string().trim().regex(/^\d{10}$/, 'Account number must be a 10-digit NUBAN.'),
  accountHolderName: z.string().trim().min(2).max(120),
  setAsDefault: z.boolean().default(true),
});

const setWithdrawalPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{4,6}$/, 'Withdrawal PIN must be 4 to 6 digits.'),
  currentPin: z.string().trim().optional(),
});

const requestWithdrawalSchema = z.object({
  amountKobo: z.number().int().positive().max(500000000),
  bankAccountId: z.string().trim().min(1).max(128).optional(),
  pin: z.string().trim().regex(/^\d{4,6}$/, 'Valid 4 to 6 digit withdrawal PIN is required.'),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
});

const adminWithdrawalReviewSchema = z.object({
  decision: z.enum(['approved', 'processing', 'completed', 'rejected', 'failed']),
  rejectionReason: z.string().trim().max(400).default(''),
  adminNote: z.string().trim().max(400).default(''),
});

const updateCustomerSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().max(300).optional(),
  anonymize: z.boolean().optional(),
});

const createTrackingLinkSchema = z.object({
  label: z.string().trim().min(2).max(80),
  campaign: z.string().trim().min(2).max(80),
  channel: z.enum(['whatsapp', 'instagram', 'tiktok', 'qr_print', 'direct', 'other']).default('other'),
});

const toggleTrackingLinkSchema = z.object({
  active: z.boolean(),
});

const upsertStoreNoticeSchema = z.object({
  title: z.string().trim().min(3).max(90),
  message: z.string().trim().min(5).max(280),
  tone: z.enum(['info', 'promo', 'hours']).default('info'),
  enabled: z.boolean(),
  expiresAt: z.string().trim().max(64).default(''),
});

const updateReferralConfigSchema = z.object({
  enabled: z.boolean(),
  rewardType: z.enum(['fixed_kobo', 'percentage_bps']),
  rewardValue: z.number().int().min(0).max(5000000),
  maxRewardPerOrderKobo: z.number().int().min(0).max(5000000),
  minimumOrderAmountKobo: z.number().int().min(0).max(50000000),
  referralCodePrefix: z.string().trim().min(2).max(10).default('HHREF'),
});

const createReferralCodeSchema = z.object({
  storeId: z.string().trim().min(1).max(128).optional(),
});

const publicTrackingVisitSchema = z.object({
  visitorToken: z.string().trim().min(4).max(128),
});

const adminReferralReviewSchema = z.object({
  decision: z.enum(['qualified', 'rejected_abuse']),
  rejectionReason: z.string().trim().max(300).default(''),
});

const isoDateKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD UTC format.');

const analyticsQuerySchema = z.object({
  preset: z
    .enum(['today', 'yesterday', '7d', '30d', '90d', 'this_month', 'last_month', 'all', 'custom'])
    .default('30d'),
  startDate: isoDateKeySchema.optional(),
  endDate: isoDateKeySchema.optional(),
  category: z.string().trim().max(80).default('All'),
  tier: z.enum(['all', 'starter_and_pro', 'pro_only']).default('all'),
});

const marketingOverviewQuerySchema = z.object({
  preset: z
    .enum(['today', 'yesterday', '7d', '30d', '90d', 'this_month', 'last_month', 'all', 'custom'])
    .default('all'),
  startDate: isoDateKeySchema.optional(),
  endDate: isoDateKeySchema.optional(),
});

const exportReportQuerySchema = analyticsQuerySchema.extend({
  type: z.enum(['pnl', 'products', 'marketing', 'customers_summary']).default('pnl'),
});

const smartProfitQuerySchema = analyticsQuerySchema.extend({
  granularity: z.enum(['daily', 'weekly', 'monthly']).default('daily'),
  otherCostPerOrderKobo: z.coerce.number().int().min(0).max(50_000_000).default(0),
  otherCostPerUnitKobo: z.coerce.number().int().min(0).max(50_000_000).default(0),
});

const simulateProfitSchema = z.object({
  unitCostKobo: z.number().int().min(100).max(500_000_000),
  unitSellingPriceKobo: z.number().int().min(100).max(500_000_000),
  monthlyUnits: z.number().int().min(1).max(100_000).default(40),
  unitsPerOrder: z.number().int().min(1).max(50).default(1),
  platformFeeRateBps: z.number().int().min(0).max(5000).default(DEFAULT_OPTION_A_PLATFORM_FEE_BPS),
  otherCostPerOrderKobo: z.number().int().min(0).max(50_000_000).default(0),
  otherCostPerUnitKobo: z.number().int().min(0).max(50_000_000).default(0),
  targetNetMarginPercent: z.number().min(1).max(75).optional(),
});

const virtualNumberCountriesQuerySchema = z.object({
  search: z.string().trim().max(80).default(''),
  region: z.string().trim().max(40).default('All'),
  letter: z.string().trim().max(4).default('ALL'),
  availability: z
    .enum([
      'all',
      'available',
      'temporarily_unavailable',
      'unsupported',
      'supplier_integration_pending',
    ])
    .default('all'),
  popularOnly: z.enum(['true', 'false']).default('false'),
  sortBy: z.enum(['popular', 'az']).default('popular'),
  page: z.coerce.number().int().min(1).max(50).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
  audience: z.enum(['reseller', 'public']).default('reseller'),
  storeId: z.string().trim().min(1).max(128).optional(),
});

const virtualNumberCheckSchema = z.object({
  isoCode: z.string().trim().length(2),
  serviceCode: z.enum([
    'whatsapp_business',
    'telegram',
    'sms_verification',
    'voice_business',
    'ecommerce_otp',
  ]),
  numberType: z.enum(['local', 'mobile', 'toll_free', 'otp_verification']).optional(),
  storeId: z.string().trim().min(1).max(128).optional(),
  quantity: z.number().int().min(1).max(50).default(1),
});

const virtualNumberCancelSchema = z.object({
  reason: z.string().trim().min(3).max(300).default('Cancelled before live supplier activation.'),
});

export function createApiV1Router(options: CreateApiV1RouterOptions = {}): express.Router {
  const router = express.Router();
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const virtualNumbersAdapter =
    options.virtualNumberAdapter ?? createVirtualNumberSupplierAdapter();
  const processedWebhookEvents = new Set<string>();
  const withdrawalUserLocks = new Map<string, Promise<unknown>>();
  const withdrawalDocLocks = new Map<string, Promise<unknown>>();
  const refundDocLocks = new Map<string, Promise<unknown>>();
  const checkoutIdempotencyLocks = new Map<string, Promise<unknown>>();

  const runWithKeyLock = async <T>(
    lockMap: Map<string, Promise<unknown>>,
    key: string,
    fn: () => Promise<T>,
  ): Promise<T> => {
    const prev = lockMap.get(key) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = prev.catch(() => undefined).then(() => gate);
    lockMap.set(key, queued);
    await prev.catch(() => undefined);
    try {
      return await fn();
    } finally {
      release();
      if (lockMap.get(key) === queued) {
        lockMap.delete(key);
      }
    }
  };

  const readDocWithMeta = async (
    db: FirestoreClient,
    docPath: string,
    idToken?: string,
  ): Promise<{ data: Record<string, unknown>; updateTime?: string } | null> => {
    if (db.getDocWithMeta) {
      const res = await db.getDocWithMeta(docPath, idToken);
      return res ? { data: res.data, updateTime: res.updateTime || undefined } : null;
    }
    const data = await db.getDoc(docPath, idToken);
    return data ? { data } : null;
  };

  const getFirestore = (): FirestoreClient => {
    if (options.firestoreClient) {
      return options.firestoreClient;
    }
    const config = loadFirebaseAppletConfig();
    if (!config) {
      throw new ApiHttpError(
        503,
        'FIREBASE_NOT_CONFIGURED',
        'Firebase Firestore configuration is not available.',
      );
    }
    return createFirestoreRestClient(config);
  };

  const verifyToken = options.verifyToken ?? createDefaultTokenVerifier();
  const requireAuth = createRequireFirebaseAuth(verifyToken);

  const authRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a minute and try again.',
      },
    },
  });

  const withdrawalSecurityRateLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'WITHDRAWAL_RATE_LIMIT',
        message: 'Too many withdrawal security requests. Please wait before trying again.',
      },
    },
  });

  router.get('/health', (_req, res) => {
    const config = loadFirebaseAppletConfig();
    const firebaseProjectId =
      options.firebaseProjectId ??
      config?.projectId ??
      process.env.FIREBASE_PROJECT_ID ??
      process.env.VITE_FIREBASE_PROJECT_ID ??
      '';

    res.status(200).json({
      status: 'ok',
      service: 'hustle-hub-api',
      apiVersion: 'v1',
      environment: nodeEnv,
      firebaseConfigured: Boolean(firebaseProjectId.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  // Unified admin RBAC authority helper (M11 Phase 1).
  // Primary authority: valid /admins/{uid} marker document.
  // Bootstrap email fallback prevents accidental administrator lockout until
  // live /admins/{uid} marker provisioning is confirmed.
  const BOOTSTRAP_ADMIN_EMAIL = 'abdullahimoyo66@gmail.com';
  type AdminAuthoritySource = 'admin_marker' | 'bootstrap_email' | 'none';

  const isValidAdminMarkerDoc = (
    marker: Record<string, unknown> | null,
    expectedUid: string,
  ): boolean => {
    if (!marker) return false;
    if (marker.uid !== expectedUid) return false;
    if (typeof marker.grantedAt === 'string') {
      return marker.grantedAt.trim().length >= 10 && !Number.isNaN(Date.parse(marker.grantedAt));
    }
    return false;
  };

  const evaluateAdminAccess = async (
    caller: { uid: string; email: string; emailVerified: boolean; idToken: string },
    db: FirestoreClient,
  ): Promise<{ isAdmin: boolean; source: AdminAuthoritySource; hasAdminMarker: boolean }> => {
    if (!caller.emailVerified) {
      return { isAdmin: false, source: 'none', hasAdminMarker: false };
    }
    const adminMarker = await db.getDoc(`admins/${caller.uid}`, caller.idToken).catch(() => null);
    const hasAdminMarker = isValidAdminMarkerDoc(adminMarker, caller.uid);
    if (hasAdminMarker) {
      return { isAdmin: true, source: 'admin_marker', hasAdminMarker: true };
    }
    if (caller.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
      return { isAdmin: true, source: 'bootstrap_email', hasAdminMarker: false };
    }
    return { isAdmin: false, source: 'none', hasAdminMarker: false };
  };

  // Auth & profile endpoints
  router.get('/auth/me', authRateLimiter, requireAuth, async (req, res, next) => {
    try {
      const caller = req.firebaseAuth!;
      const db = getFirestore();
      const [userDoc, adminAccess] = await Promise.all([
        db.getDoc(`users/${caller.uid}`, caller.idToken),
        evaluateAdminAccess(caller, db),
      ]);

      res.status(200).json({
        uid: caller.uid,
        email: caller.email,
        emailVerified: caller.emailVerified,
        profile: userDoc,
        isAdmin: adminAccess.isAdmin,
        adminAuthority: adminAccess.source,
        hasAdminMarker: adminAccess.hasAdminMarker,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/register-profile', authRateLimiter, requireAuth, async (req, res, next) => {
    try {
      const parsed = registerProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiHttpError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Invalid registration payload.',
        );
      }

      const caller = req.firebaseAuth!;
      const db = getFirestore();
      const existingUser = await db.getDoc(`users/${caller.uid}`, caller.idToken);

      if (existingUser) {
        res.status(200).json({ profile: existingUser, created: false });
        return;
      }

      const newProfile: Record<string, unknown> = {
        uid: caller.uid,
        email: caller.email,
        fullName: parsed.data.fullName,
        role: 'reseller',
        emailVerified: caller.emailVerified,
        onboardingCompleted: false,
        onboardingStep: caller.emailVerified ? 'store-wizard' : 'verify-email',
        activeSubscriptionStatus: 'none',
      };

      if (parsed.data.intendedPlanId) {
        newProfile.intendedPlanId = parsed.data.intendedPlanId;
      }
      if (parsed.data.intendedBillingPeriod) {
        newProfile.intendedBillingPeriod = parsed.data.intendedBillingPeriod;
      }

      await db.createDoc(`users/${caller.uid}`, newProfile, caller.idToken);
      const saved = await db.getDoc(`users/${caller.uid}`, caller.idToken);
      res.status(201).json({ profile: saved ?? newProfile, created: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/sync-verification', authRateLimiter, requireAuth, async (req, res, next) => {
    try {
      const caller = req.firebaseAuth!;
      if (!caller.emailVerified) {
        throw new ApiHttpError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Email address is not verified yet. Please click the verification link in your inbox.',
        );
      }

      const db = getFirestore();
      const existingUser = await db.getDoc(`users/${caller.uid}`, caller.idToken);
      if (!existingUser) {
        const created: Record<string, unknown> = {
          uid: caller.uid,
          email: caller.email,
          fullName: caller.name || caller.email.split('@')[0] || 'Reseller',
          role: 'reseller',
          emailVerified: true,
          onboardingCompleted: false,
          onboardingStep: 'store-wizard',
          activeSubscriptionStatus: 'none',
        };
        await db.createDoc(`users/${caller.uid}`, created, caller.idToken);
        const saved = await db.getDoc(`users/${caller.uid}`, caller.idToken);
        res.status(200).json({ profile: saved ?? created });
        return;
      }

      const nextStep =
        existingUser.onboardingCompleted === true ? 'completed' : 'store-wizard';

      await db.updateDocFields(
        `users/${caller.uid}`,
        {
          emailVerified: true,
          onboardingStep: nextStep,
        },
        caller.idToken,
      );

      const updated = await db.getDoc(`users/${caller.uid}`, caller.idToken);
      res.status(200).json({ profile: updated });
    } catch (err) {
      next(err);
    }
  });

  // Store Setup Wizard endpoints (require verified email)
  router.get(
    '/stores/check-slug',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const rawSlug = typeof req.query.slug === 'string' ? req.query.slug : '';
        const slug = sanitizeStoreSlug(rawSlug);
        if (slug.length < 2) {
          throw new ApiHttpError(
            400,
            'INVALID_SLUG',
            'Store slug must contain at least 2 alphanumeric characters.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const existingSlug = await db.getDoc(`storeSlugs/${slug}`, caller.idToken);

        const available = !existingSlug || existingSlug.ownerUid === caller.uid;
        res.status(200).json({
          slug,
          available,
          ownedByCurrentUser: Boolean(existingSlug && existingSlug.ownerUid === caller.uid),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/stores/my-draft',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const storeDraft = await db.getDoc(`stores/${caller.uid}`, caller.idToken);
        res.status(200).json({ storeDraft });
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/stores/draft',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = storeDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid store draft payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const input = parsed.data;
        const normalizedSlug = input.storeSlug ? sanitizeStoreSlug(input.storeSlug) : '';

        if (normalizedSlug && normalizedSlug.length < 2) {
          throw new ApiHttpError(
            400,
            'INVALID_SLUG',
            'Store URL slug must be at least 2 characters.',
          );
        }

        // Enforce Starter vs Pro product & pricing rules server-side
        const eligibleIds = new Set(
          getEligibleProductsForPlan(input.intendedPlanId).map((product) => product.id),
        );
        const filteredProductIds = Array.from(
          new Set(input.selectedProductIds.filter((id) => eligibleIds.has(id))),
        );
        const sanitizedOverrides: Record<string, number> = {};
        if (input.intendedPlanId === 'pro') {
          for (const [productId, price] of Object.entries(input.productPriceOverrides)) {
            if (eligibleIds.has(productId)) {
              sanitizedOverrides[productId] = Math.round(price);
            }
          }
        }

        const existingStore = await db.getDoc(`stores/${caller.uid}`, caller.idToken);
        const previousSlug =
          existingStore && typeof existingStore.storeSlug === 'string'
            ? existingStore.storeSlug
            : '';

        const writes: FirestoreCommitWrite[] = [];

        // Check and reserve slug if non-empty and changed
        if (normalizedSlug && normalizedSlug !== previousSlug) {
          const slugDoc = await db.getDoc(`storeSlugs/${normalizedSlug}`, caller.idToken);
          if (slugDoc && slugDoc.ownerUid !== caller.uid) {
            throw new ApiHttpError(
              409,
              'SLUG_TAKEN',
              `The store address "${normalizedSlug}.hustlehub.app" is already taken. Choose another slug.`,
            );
          }

          if (!slugDoc) {
            writes.push({
              type: 'create',
              docPath: `storeSlugs/${normalizedSlug}`,
              data: {
                slug: normalizedSlug,
                ownerUid: caller.uid,
                storeId: caller.uid,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }

          if (previousSlug) {
            const oldSlugDoc = await db.getDoc(`storeSlugs/${previousSlug}`, caller.idToken);
            if (oldSlugDoc && oldSlugDoc.ownerUid === caller.uid) {
              writes.push({
                type: 'delete',
                docPath: `storeSlugs/${previousSlug}`,
              });
            }
          }
        }

        const storePayload: Record<string, unknown> = {
          storeId: caller.uid,
          ownerUid: caller.uid,
          storeName: input.storeName,
          storeSlug: normalizedSlug,
          description: input.description,
          themeMode: input.themeMode,
          paletteId: input.paletteId,
          typographyStyle: input.typographyStyle,
          logoDataUrl: input.logoDataUrl,
          logoFileName: input.logoFileName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          defaultMarkupPercent: input.defaultMarkupPercent,
          productPriceOverrides: sanitizedOverrides,
          selectedProductIds: filteredProductIds,
          intendedPlanId: input.intendedPlanId,
          intendedBillingPeriod: input.intendedBillingPeriod,
          wizardStep: input.wizardStep,
          // Strictly locked server-side until M3 payment activation
          status: 'draft_private',
          published: false,
          subscriptionActivated: false,
        };

        if (!existingStore) {
          writes.push({
            type: 'create',
            docPath: `stores/${caller.uid}`,
            data: storePayload,
            serverTimestamps: ['createdAt', 'updatedAt'],
          });
        } else {
          const updateFields = [
            'storeName',
            'storeSlug',
            'description',
            'themeMode',
            'paletteId',
            'typographyStyle',
            'logoDataUrl',
            'logoFileName',
            'contactEmail',
            'contactPhone',
            'defaultMarkupPercent',
            'productPriceOverrides',
            'selectedProductIds',
            'intendedPlanId',
            'intendedBillingPeriod',
            'wizardStep',
          ];
          const updateData: Record<string, unknown> = {};
          for (const key of updateFields) {
            updateData[key] = storePayload[key];
          }
          writes.push({
            type: 'update',
            docPath: `stores/${caller.uid}`,
            data: updateData,
            updateFields,
            serverTimestamps: ['updatedAt'],
          });
        }

        // Sync intended plan & onboarding completion on users/{uid}
        const existingUser = await db.getDoc(`users/${caller.uid}`, caller.idToken);
        if (existingUser) {
          const userUpdate: Record<string, unknown> = {
            intendedPlanId: input.intendedPlanId,
            intendedBillingPeriod: input.intendedBillingPeriod,
            onboardingStep:
              input.completeWizard || existingUser.onboardingCompleted === true
                ? 'completed'
                : 'store-wizard',
          };
          if (input.completeWizard) {
            userUpdate.onboardingCompleted = true;
          }
          writes.push({
            type: 'update',
            docPath: `users/${caller.uid}`,
            data: userUpdate,
            updateFields: Object.keys(userUpdate),
            serverTimestamps: ['updatedAt'],
          });
        }

        await db.commitWrites(writes, caller.idToken);
        const savedStore = await db.getDoc(`stores/${caller.uid}`, caller.idToken);
        res.status(200).json({ storeDraft: savedStore ?? storePayload });
      } catch (err) {
        next(err);
      }
    },
  );

  // Admin route gate: rejects non-admins with 403
  router.get('/admin/overview', authRateLimiter, requireAuth, requireVerifiedEmail, async (req, res, next) => {
    try {
      const caller = req.firebaseAuth!;
      const db = getFirestore();
      const adminAccess = await evaluateAdminAccess(caller, db);

      if (!adminAccess.isAdmin) {
        throw new ApiHttpError(
          403,
          'FORBIDDEN_ADMIN_ONLY',
          'Administrator privileges are required for this endpoint.',
        );
      }

      res.status(200).json({
        status: 'ok',
        adminUid: caller.uid,
        adminEmail: caller.email,
        adminAuthority: adminAccess.source,
        hasAdminMarker: adminAccess.hasAdminMarker,
      });
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // M3 — PAYMENT INFRASTRUCTURE & SUBSCRIPTION MANAGEMENT (SANDBOX MODE ONLY)
  // =========================================================================

  router.get('/payments/provider-comparison', (_req, res) => {
    res.status(200).json({
      sandboxMode: isSandboxPaymentMode(),
      ...PAYMENT_PROVIDER_COMPARISON,
    });
  });

  const buildIntroPromoRedemptionKey = (email: string, uid: string) => {
    const normalized = normalizeEmailForPromo(email);
    const seed = normalized && normalized.includes('@') ? normalized : `uid:${uid}`;
    const emailHash = crypto.createHash('sha256').update(seed).digest('hex');
    return {
      emailHash,
      redemptionKey: `fm15_${emailHash.slice(0, 40)}`,
    };
  };

  const evaluateIntroPromoEligibilityForCaller = async (
    db: FirestoreClient,
    caller: { uid: string; email: string; idToken: string },
    options?: { ignorePaymentRef?: string },
  ) => {
    const { emailHash, redemptionKey } = buildIntroPromoRedemptionKey(caller.email, caller.uid);
    const [existingSub, redemptionByEmail, redemptionsByUid, paymentRows] = await Promise.all([
      db.getDoc(`subscriptions/${caller.uid}`, caller.idToken) as Promise<SubscriptionRecord | null>,
      db.getDoc(`promoRedemptions/${redemptionKey}`, caller.idToken).catch(() => null),
      db
        .runQuery(
          {
            collectionId: 'promoRedemptions',
            filters: [{ field: 'uid', op: 'EQUAL', value: caller.uid }],
            limit: 5,
          },
          caller.idToken,
        )
        .catch(() => []),
      db.runQuery(
        {
          collectionId: 'subscriptionPayments',
          filters: [{ field: 'uid', op: 'EQUAL', value: caller.uid }],
          limit: 50,
        },
        caller.idToken,
      ),
    ]);

    const alreadyRedeemed = Boolean(
      existingSub?.introPromoRedeemed === true ||
        redemptionByEmail !== null ||
        redemptionsByUid.length > 0,
    );
    const hasPriorSettledPayment = paymentRows.some((row) => {
      if (options?.ignorePaymentRef && row.id === options.ignorePaymentRef) {
        return false;
      }
      const status = String(row.data.status ?? '');
      return status === 'successful' || status === 'refunded';
    });

    const eligible = !alreadyRedeemed && !hasPriorSettledPayment;
    const reason = alreadyRedeemed
      ? 'Introductory 15% first-month discount has already been redeemed for this account/email.'
      : hasPriorSettledPayment
        ? 'Introductory 15% first-month discount applies only to new subscribers on their first monthly payment.'
        : 'Eligible! 15% off your first monthly subscription payment is applied automatically. Renewals bill at normal rates.';

    return {
      emailHash,
      redemptionKey,
      existingSub,
      alreadyRedeemed,
      hasPriorSettledPayment,
      summary: buildIntroPromoSummary({
        eligible,
        alreadyRedeemed,
        reason,
      }),
    };
  };

  router.get(
    '/subscriptions/me',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const promoCtx = await evaluateIntroPromoEligibilityForCaller(db, caller);
        const subscription = promoCtx.existingSub;
        const entitlements = evaluateSubscriptionEntitlements(subscription);

        res.status(200).json({
          sandboxMode: isSandboxPaymentMode(),
          subscription,
          entitlements,
          introPromo: promoCtx.summary,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/payments/history',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const rows = await db.runQuery(
          {
            collectionId: 'subscriptionPayments',
            filters: [{ field: 'uid', op: 'EQUAL', value: caller.uid }],
            limit: 50,
          },
          caller.idToken,
        );

        const payments = rows
          .map((row) => ({ reference: row.id, ...row.data }))
          .sort((a, b) => {
            const aTime = Date.parse(String((a as { createdAt?: string }).createdAt ?? ''));
            const bTime = Date.parse(String((b as { createdAt?: string }).createdAt ?? ''));
            return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
          });

        res.status(200).json({
          sandboxMode: isSandboxPaymentMode(),
          payments,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/payments/initiate',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = initiatePaymentSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid payment initiation request.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const { planId, billingPeriod, channel, idempotencyKey } = parsed.data;
        // Strictly ignore any client-supplied discount/price; compute eligibility solely server-side
        const promoCtx = await evaluateIntroPromoEligibilityForCaller(db, caller);
        const pricing = getPlanPricingKobo(planId, billingPeriod, {
          introPromoEligible: promoCtx.summary.eligible,
        });
        const nowMs = Date.now();

        // Idempotency protection: reuse existing unexpired pending or successful record matching same key & amount
        if (idempotencyKey) {
          const existingDocs = await db.runQuery(
            {
              collectionId: 'subscriptionPayments',
              filters: [
                { field: 'uid', op: 'EQUAL', value: caller.uid },
                { field: 'idempotencyKey', op: 'EQUAL', value: idempotencyKey },
              ],
              limit: 5,
            },
            caller.idToken,
          );
          const match = existingDocs.find((item) => {
            const d = item.data;
            const status = String(d.status ?? '');
            const expMs = Date.parse(String(d.expiresAt ?? ''));
            const unexpiredPending = status === 'pending' && Number.isFinite(expMs) && expMs > nowMs;
            return (
              d.planId === planId &&
              d.billingPeriod === billingPeriod &&
              ((unexpiredPending && Number(d.amountKobo) === pricing.amountKobo) ||
                status === 'successful')
            );
          });
          if (match) {
            const instructions = buildSandboxPaymentInstructions({
              reference: match.id,
              channel: (match.data.channel as PaymentChannel) || channel,
              amountKobo: Number(match.data.amountKobo ?? pricing.amountKobo),
              expiresAt: String(match.data.expiresAt ?? new Date(nowMs + 30 * 60 * 1000).toISOString()),
            });
            res.status(200).json({
              idempotent: true,
              sandboxMode: true,
              payment: { reference: match.id, ...match.data },
              instructions,
              introPromo: promoCtx.summary,
            });
            return;
          }
        }

        const reference = generateSubscriptionReference(caller.uid, nowMs);
        const expiresAt = new Date(nowMs + 30 * 60 * 1000).toISOString();
        const paymentDoc: Record<string, unknown> = {
          reference,
          uid: caller.uid,
          planId,
          billingPeriod,
          channel,
          provider: 'paystack',
          environment: 'sandbox',
          liveChargeExecuted: false,
          currency: 'NGN',
          amountKobo: pricing.amountKobo,
          originalAmountKobo: pricing.originalAmountKobo,
          discountAmountKobo: pricing.discountAmountKobo,
          renewalAmountKobo: pricing.renewalAmountKobo,
          introPromoApplied: pricing.introPromoApplied,
          introPromoCode: pricing.introPromoCode,
          status: 'pending',
          idempotencyKey: idempotencyKey ?? reference,
          serverVerified: false,
          serverProof: '',
          expiresAt,
          verifiedAt: '',
        };

        const existingSub = promoCtx.existingSub;
        const writes: FirestoreCommitWrite[] = [
          {
            type: 'create',
            docPath: `subscriptionPayments/${reference}`,
            data: paymentDoc,
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
        ];

        // Create/update subscription to pending only if not currently active
        if (!existingSub) {
          writes.push({
            type: 'create',
            docPath: `subscriptions/${caller.uid}`,
            data: {
              uid: caller.uid,
              planId,
              billingPeriod,
              status: 'pending',
              environment: 'sandbox',
              liveBillingActive: false,
              lastPaymentRef: reference,
              amountKobo: pricing.amountKobo,
              originalAmountKobo: pricing.originalAmountKobo,
              discountAmountKobo: pricing.discountAmountKobo,
              renewalAmountKobo: pricing.renewalAmountKobo,
              introPromoApplied: pricing.introPromoApplied,
              introPromoCode: pricing.introPromoCode,
              introPromoRedeemed: false,
              currency: 'NGN',
              startedAt: '',
              expiresAt: '',
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          });
        } else if (existingSub.status !== 'active') {
          const updateData = {
            planId,
            billingPeriod,
            status: 'pending',
            lastPaymentRef: reference,
            amountKobo: pricing.amountKobo,
            originalAmountKobo: pricing.originalAmountKobo,
            discountAmountKobo: pricing.discountAmountKobo,
            renewalAmountKobo: pricing.renewalAmountKobo,
            introPromoApplied: pricing.introPromoApplied,
            introPromoCode: pricing.introPromoCode,
            introPromoRedeemed: Boolean(existingSub.introPromoRedeemed),
          };
          writes.push({
            type: 'update',
            docPath: `subscriptions/${caller.uid}`,
            data: updateData,
            updateFields: Object.keys(updateData),
            serverTimestamps: ['updatedAt'],
          });
        }

        const logId = `log_${nowMs}_${caller.uid.slice(0, 8)}`;
        const promoNote = pricing.introPromoApplied
          ? ` [Intro Promo ${pricing.introPromoCode}: ${pricing.discountAmountKobo} kobo off ${pricing.originalAmountKobo} kobo]`
          : '';
        writes.push({
          type: 'create',
          docPath: `auditLogs/${logId}`,
          data: {
            logId,
            actorUid: caller.uid,
            action: 'subscription_payment_initiated',
            resourceType: 'subscriptionPayment',
            resourceId: reference,
            environment: 'sandbox',
            summary: `Initiated sandbox ${planId} (${billingPeriod}) payment for ${pricing.amountKobo} kobo.${promoNote}`,
          },
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        await db.commitWrites(writes, caller.idToken);
        const savedPayment = await db.getDoc(`subscriptionPayments/${reference}`, caller.idToken);
        const instructions = buildSandboxPaymentInstructions({
          reference,
          channel,
          amountKobo: pricing.amountKobo,
          expiresAt,
        });

        res.status(201).json({
          idempotent: false,
          sandboxMode: true,
          payment: savedPayment ?? paymentDoc,
          instructions,
          introPromo: promoCtx.summary,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/payments/verify',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = verifyPaymentSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid verification payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const { reference, simulatedOutcome } = parsed.data;

        const payment = await db.getDoc(`subscriptionPayments/${reference}`, caller.idToken);
        if (!payment) {
          throw new ApiHttpError(404, 'PAYMENT_NOT_FOUND', 'Payment reference was not found.');
        }
        if (payment.uid !== caller.uid) {
          throw new ApiHttpError(
            403,
            'PAYMENT_OWNERSHIP_MISMATCH',
            'You are not authorized to verify this payment reference.',
          );
        }

        const currentStatus = String(payment.status ?? 'pending') as PaymentStatus;
        const planId = (payment.planId === 'pro' ? 'pro' : 'starter') as 'starter' | 'pro';
        const billingPeriod = (
          payment.billingPeriod === 'quarterly' || payment.billingPeriod === 'yearly'
            ? payment.billingPeriod
            : 'monthly'
        ) as 'monthly' | 'quarterly' | 'yearly';
        const isPromoPayment = payment.introPromoApplied === true;
        if (isPromoPayment && billingPeriod !== 'monthly') {
          throw new ApiHttpError(
            409,
            'PAYMENT_AMOUNT_MISMATCH',
            'First-month introductory discount applies only to monthly billing.',
          );
        }

        const expectedPricing = getPlanPricingKobo(planId, billingPeriod, {
          introPromoEligible: isPromoPayment,
        });
        const amountKobo = Number(payment.amountKobo ?? 0);

        if (amountKobo !== expectedPricing.amountKobo || payment.currency !== 'NGN') {
          throw new ApiHttpError(
            409,
            'PAYMENT_AMOUNT_MISMATCH',
            'Stored payment amount does not match official NGN plan pricing.',
          );
        }

        if (
          (payment.originalAmountKobo !== undefined &&
            Number(payment.originalAmountKobo) !== expectedPricing.originalAmountKobo) ||
          (payment.discountAmountKobo !== undefined &&
            Number(payment.discountAmountKobo) !== expectedPricing.discountAmountKobo) ||
          (payment.renewalAmountKobo !== undefined &&
            Number(payment.renewalAmountKobo) !== expectedPricing.renewalAmountKobo)
        ) {
          throw new ApiHttpError(
            409,
            'PAYMENT_AMOUNT_MISMATCH',
            'Stored promotional pricing breakdown does not match official server pricing.',
          );
        }

        // Idempotent return if already successful
        if (currentStatus === 'successful') {
          const promoCtx = await evaluateIntroPromoEligibilityForCaller(db, caller);
          res.status(200).json({
            idempotent: true,
            sandboxMode: true,
            payment,
            subscription: promoCtx.existingSub,
            entitlements: evaluateSubscriptionEntitlements(promoCtx.existingSub),
            introPromo: promoCtx.summary,
          });
          return;
        }

        const nowMs = Date.now();
        const expiresAtMs = Date.parse(String(payment.expiresAt ?? ''));
        const isClockExpired = Number.isFinite(expiresAtMs) && nowMs > expiresAtMs;

        const targetStatus: PaymentStatus =
          isClockExpired || simulatedOutcome === 'expired'
            ? 'expired'
            : simulatedOutcome === 'failed'
              ? 'failed'
              : 'successful';

        if (!canTransitionPaymentStatus(currentStatus, targetStatus)) {
          throw new ApiHttpError(
            409,
            'PAYMENT_TERMINAL_STATE',
            `Cannot verify payment in terminal "${currentStatus}" state.`,
          );
        }

        // Independent server-side verification check (sandbox mode only; never trusts client status)
        if (!isSandboxPaymentMode()) {
          throw new ApiHttpError(
            503,
            'LIVE_BILLING_DISABLED',
            'Live billing is intentionally disabled in this sandbox build.',
          );
        }

        const promoCtx = await evaluateIntroPromoEligibilityForCaller(db, caller, {
          ignorePaymentRef: reference,
        });
        const existingSub = promoCtx.existingSub;

        if (targetStatus === 'successful' && isPromoPayment && !promoCtx.summary.eligible) {
          throw new ApiHttpError(
            409,
            'INTRO_PROMO_ALREADY_REDEEMED',
            promoCtx.summary.reason,
          );
        }

        const verifiedAt = new Date(nowMs).toISOString();
        const serverProof = computeServerVerificationProof({
          reference,
          uid: caller.uid,
          amountKobo,
          status: targetStatus,
        });

        const paymentUpdate: Record<string, unknown> = {
          status: targetStatus,
          serverVerified: true,
          serverProof,
          verifiedAt,
        };

        const writes: FirestoreCommitWrite[] = [
          {
            type: 'update',
            docPath: `subscriptionPayments/${reference}`,
            data: paymentUpdate,
            updateFields: Object.keys(paymentUpdate),
            serverTimestamps: ['updatedAt'],
          },
        ];

        if (targetStatus === 'successful') {
          const startedAt = verifiedAt;
          const periodExpiresAt = computeSubscriptionExpiryIso(billingPeriod, startedAt);
          const promoRedeemedNow = Boolean(existingSub?.introPromoRedeemed || isPromoPayment);

          if (isPromoPayment) {
            writes.push({
              type: 'create',
              docPath: `promoRedemptions/${promoCtx.redemptionKey}`,
              data: {
                redemptionKey: promoCtx.redemptionKey,
                promoCode: INTRO_MONTHLY_PROMO_CODE,
                uid: caller.uid,
                emailHash: promoCtx.emailHash,
                planId,
                paymentRef: reference,
                originalAmountKobo: expectedPricing.originalAmountKobo,
                discountAmountKobo: expectedPricing.discountAmountKobo,
                discountedAmountKobo: expectedPricing.amountKobo,
                redeemedAt: verifiedAt,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }

          const subData: Record<string, unknown> = {
            uid: caller.uid,
            planId,
            billingPeriod,
            status: 'active',
            environment: 'sandbox',
            liveBillingActive: false,
            lastPaymentRef: reference,
            amountKobo,
            originalAmountKobo: expectedPricing.originalAmountKobo,
            discountAmountKobo: expectedPricing.discountAmountKobo,
            renewalAmountKobo: expectedPricing.renewalAmountKobo,
            introPromoApplied: isPromoPayment,
            introPromoCode: isPromoPayment ? INTRO_MONTHLY_PROMO_CODE : '',
            introPromoRedeemed: promoRedeemedNow,
            currency: 'NGN',
            startedAt,
            expiresAt: periodExpiresAt,
          };
          if (!existingSub) {
            writes.push({
              type: 'create',
              docPath: `subscriptions/${caller.uid}`,
              data: subData,
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          } else {
            const subUpdateFields = [
              'planId',
              'billingPeriod',
              'status',
              'lastPaymentRef',
              'amountKobo',
              'originalAmountKobo',
              'discountAmountKobo',
              'renewalAmountKobo',
              'introPromoApplied',
              'introPromoCode',
              'introPromoRedeemed',
              'startedAt',
              'expiresAt',
            ];
            const subUpdatePayload: Record<string, unknown> = {};
            for (const f of subUpdateFields) subUpdatePayload[f] = subData[f];
            writes.push({
              type: 'update',
              docPath: `subscriptions/${caller.uid}`,
              data: subUpdatePayload,
              updateFields: subUpdateFields,
              serverTimestamps: ['updatedAt'],
            });
          }

          // Sync reseller store draft plan & filter out Pro items if Starter
          const existingStore = await db.getDoc(`stores/${caller.uid}`, caller.idToken);
          if (existingStore) {
            const currentSelected = Array.isArray(existingStore.selectedProductIds)
              ? existingStore.selectedProductIds.map(String)
              : [];
            const eligibleIds = new Set(getEligibleProductsForPlan(planId).map((p) => p.id));
            const filteredSelected = currentSelected.filter((id) => eligibleIds.has(id));
            const storeUpdate: Record<string, unknown> = {
              intendedPlanId: planId,
              intendedBillingPeriod: billingPeriod,
              selectedProductIds:
                filteredSelected.length > 0
                  ? filteredSelected
                  : Array.from(eligibleIds).slice(0, 2),
            };
            writes.push({
              type: 'update',
              docPath: `stores/${caller.uid}`,
              data: storeUpdate,
              updateFields: Object.keys(storeUpdate),
              serverTimestamps: ['updatedAt'],
            });
          }
        } else if (existingSub && existingSub.status === 'pending') {
          const fallbackSubStatus = targetStatus === 'expired' ? 'expired' : 'inactive';
          writes.push({
            type: 'update',
            docPath: `subscriptions/${caller.uid}`,
            data: {
              status: fallbackSubStatus,
              lastPaymentRef: reference,
              introPromoRedeemed: Boolean(existingSub.introPromoRedeemed),
            },
            updateFields: ['status', 'lastPaymentRef', 'introPromoRedeemed'],
            serverTimestamps: ['updatedAt'],
          });
        }

        const logId = `log_${nowMs}_${caller.uid.slice(0, 8)}`;
        const verifyPromoNote =
          targetStatus === 'successful' && isPromoPayment
            ? ` (Intro Promo ${INTRO_MONTHLY_PROMO_CODE} redeemed; renewal at ${expectedPricing.renewalAmountKobo} kobo)`
            : '';
        writes.push({
          type: 'create',
          docPath: `auditLogs/${logId}`,
          data: {
            logId,
            actorUid: caller.uid,
            action: `subscription_payment_${targetStatus}`,
            resourceType: 'subscriptionPayment',
            resourceId: reference,
            environment: 'sandbox',
            summary: `Server-verified sandbox payment ${reference} -> ${targetStatus} (${amountKobo} kobo).${verifyPromoNote}`,
          },
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        await db.commitWrites(writes, caller.idToken);

        const updatedPayment = await db.getDoc(`subscriptionPayments/${reference}`, caller.idToken);
        const postPromoCtx = await evaluateIntroPromoEligibilityForCaller(db, caller);
        const updatedSub = postPromoCtx.existingSub;

        res.status(200).json({
          idempotent: false,
          sandboxMode: true,
          payment: updatedPayment,
          subscription: updatedSub,
          entitlements: evaluateSubscriptionEntitlements(updatedSub),
          introPromo: postPromoCtx.summary,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Paystack HMAC-SHA512 webhook foundation (signature + idempotency verified server-side)
  router.post('/webhooks/paystack', (req, res, next) => {
    try {
      const rawReq = req as RawBodyRequest;
      const signature = req.header('x-paystack-signature');
      const rawPayload = rawReq.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');

      const signatureValid = verifyPaystackWebhookSignature(
        rawPayload,
        signature,
        options.webhookSecret,
      );

      if (!signatureValid) {
        throw new ApiHttpError(
          401,
          'INVALID_WEBHOOK_SIGNATURE',
          'Missing or invalid x-paystack-signature HMAC-SHA512 signature.',
        );
      }

      const eventName =
        typeof req.body?.event === 'string' && req.body.event.trim()
          ? req.body.event.trim()
          : 'unknown';
      const reference =
        typeof req.body?.data?.reference === 'string' && req.body.data.reference.trim()
          ? req.body.data.reference.trim()
          : '';
      const eventKey = `${eventName}:${reference || rawPayload.length}`;
      const alreadyProcessed = processedWebhookEvents.has(eventKey);
      if (!alreadyProcessed) {
        processedWebhookEvents.add(eventKey);
      }

      res.status(200).json({
        received: true,
        verified: true,
        idempotentReplay: alreadyProcessed,
        environment: 'sandbox',
        event: eventName,
        reference: reference || null,
        persistenceNote:
          'Webhook HMAC-SHA512 verified. In Starter Tier Firestore mode, asynchronous settlement waits for server service-account credentials or authenticated /payments/verify.',
      });
    } catch (err) {
      next(err);
    }
  });

  // Backend entitlement enforcement endpoint (M3.4)
  router.post(
    '/sales/eligible-check',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = entitlementSaleCheckSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Product ID is required.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const catalog = await loadMergedCatalog(db, caller.idToken);
        const product = catalog.find(
          (p) => p.productId === parsed.data.productId && p.status === 'active',
        );
        if (!product) {
          throw new ApiHttpError(404, 'PRODUCT_NOT_FOUND', 'Catalog product does not exist.');
        }

        const rawSub = (await db.getDoc(
          `subscriptions/${caller.uid}`,
          caller.idToken,
        )) as SubscriptionRecord | null;
        const entitlements = evaluateSubscriptionEntitlements(rawSub);

        if (entitlements.effectiveStatus === 'expired') {
          throw new ApiHttpError(
            403,
            'SUBSCRIPTION_EXPIRED',
            'Your subscription has expired. Renew your plan to create new sales.',
          );
        }
        if (!entitlements.canCreateNewSales || !entitlements.planId) {
          throw new ApiHttpError(
            403,
            'SUBSCRIPTION_INACTIVE',
            'Verify a Starter or Pro sandbox subscription before creating new eligible sales.',
          );
        }
        if (product.subscriptionEligibility === 'pro_only' && !entitlements.canAccessProCategories) {
          throw new ApiHttpError(
            403,
            'PRO_PLAN_REQUIRED',
            `${product.category} is restricted to Pro subscribers. Upgrade from Starter to unlock Pro categories.`,
          );
        }

        res.status(200).json({
          eligible: true,
          sandboxMode: true,
          planId: entitlements.planId,
          productId: product.productId,
          category: product.category,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M4 — PRODUCT CATALOGUE & APPROVED SUPPLIER FOUNDATION
  // =========================================================================

  const assertAdmin = async (
    caller: { uid: string; email: string; emailVerified: boolean; idToken: string },
    db: FirestoreClient,
  ) => {
    const adminAccess = await evaluateAdminAccess(caller, db);
    if (!adminAccess.isAdmin) {
      throw new ApiHttpError(
        403,
        'FORBIDDEN_ADMIN_ONLY',
        'Administrator privileges are required for this endpoint.',
      );
    }
    return adminAccess;
  };

  const loadMergedCatalog = async (db: FirestoreClient, idToken: string): Promise<CatalogProduct[]> => {
    const suspendedSupplierIds = await loadSuspendedSupplierIds(db, idToken);
    let approvedRows: Array<{ id: string; data: Record<string, unknown> }>;

    try {
      const paged = await queryAllDocsPaginated(
        db,
        {
          collectionId: 'products',
          filters: [{ field: 'status', op: 'EQUAL', value: 'active' }],
          pageSize: 200,
        },
        idToken,
      );
      approvedRows = paged.rows;
    } catch (err) {
      const isDenied =
        err instanceof ApiHttpError &&
        (err.statusCode === 403 || err.code === 'FIRESTORE_PERMISSION_DENIED');
      // Under hardened /products allow list rules, a broad `status == 'active'` query
      // is denied whenever ANY suspended supplier still has an active listing mid-cascade.
      // When 1..10 suppliers are suspended, retry with explicit `supplierId NOT_IN` so
      // legitimate approved-supplier listings remain queryable (requires composite index
      // `status ASC, supplierId ASC, __name__ ASC` on live Firestore).
      if (isDenied && suspendedSupplierIds.size > 0 && suspendedSupplierIds.size <= 10) {
        const pagedFiltered = await queryAllDocsPaginated(
          db,
          {
            collectionId: 'products',
            filters: [
              { field: 'status', op: 'EQUAL', value: 'active' },
              { field: 'supplierId', op: 'NOT_IN', value: Array.from(suspendedSupplierIds) },
            ],
            pageSize: 200,
          },
          idToken,
        );
        approvedRows = pagedFiltered.rows;
      } else {
        throw err;
      }
    }

    const dynamicProducts = approvedRows
      .filter((row) => !suspendedSupplierIds.has(String(row.data.supplierId ?? '')))
      .map((row) => sanitizeCatalogProductForReseller(row.data, row.id));
    const visibleDemoProducts = CANONICAL_DEMO_PRODUCTS.filter(
      (item) => !suspendedSupplierIds.has(item.supplierId),
    );
    return [...visibleDemoProducts, ...dynamicProducts];
  };

  router.get(
    '/catalog/products',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [catalog, rawSub, storeDraft] = await Promise.all([
          loadMergedCatalog(db, caller.idToken),
          db.getDoc(`subscriptions/${caller.uid}`, caller.idToken),
          db.getDoc(`stores/${caller.uid}`, caller.idToken),
        ]);

        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const effectivePlan: 'starter' | 'pro' =
          entitlements.planId ??
          (storeDraft?.intendedPlanId === 'pro' ? 'pro' : 'starter');

        const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
        const tierFilter = typeof req.query.tier === 'string' ? req.query.tier.trim() : '';
        const searchQ = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

        const filtered = catalog
          .filter((item) => {
            if (categoryFilter && categoryFilter !== 'All' && item.category !== categoryFilter) {
              return false;
            }
            if (tierFilter === 'starter_and_pro' && item.subscriptionEligibility !== 'starter_and_pro') {
              return false;
            }
            if (tierFilter === 'pro_only' && item.subscriptionEligibility !== 'pro_only') {
              return false;
            }
            if (
              searchQ &&
              !item.name.toLowerCase().includes(searchQ) &&
              !item.category.toLowerCase().includes(searchQ) &&
              !item.supplierDisplayName.toLowerCase().includes(searchQ)
            ) {
              return false;
            }
            return true;
          })
          .map((item) => ({
            ...item,
            eligibleForCaller:
              effectivePlan === 'pro' || item.subscriptionEligibility === 'starter_and_pro',
          }));

        res.status(200).json({
          effectivePlan,
          entitlementStatus: entitlements.effectiveStatus,
          products: filtered,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/catalog/assistant',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [catalog, storeDraft, rawSub] = await Promise.all([
          loadMergedCatalog(db, caller.idToken),
          db.getDoc(`stores/${caller.uid}`, caller.idToken),
          db.getDoc(`subscriptions/${caller.uid}`, caller.idToken),
        ]);
        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const queryPlan = req.query.planId === 'pro' || req.query.planId === 'starter' ? req.query.planId : null;
        const planId: 'starter' | 'pro' =
          queryPlan ?? entitlements.planId ?? (storeDraft?.intendedPlanId === 'pro' ? 'pro' : 'starter');

        const queryMarkup = Number(req.query.markupPercent);
        const markupPercent = Number.isFinite(queryMarkup) && queryMarkup >= 0
          ? Math.min(500, queryMarkup)
          : Number(storeDraft?.defaultMarkupPercent ?? 50);

        const overrides =
          (storeDraft?.productPriceOverrides as Record<string, number> | undefined) ?? {};

        const recommendations = buildProductAssistantRecommendations({
          planId,
          catalog,
          markupPercent,
          priceOverrides: overrides,
        });

        res.status(200).json({
          planId,
          markupPercent,
          isDemoCatalogIncluded: true,
          recommendations,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/suppliers/register',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = supplierRegisterSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid supplier registration details.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();

        // Validate supplier business name & categories comply with catalog policy
        for (const cat of parsed.data.categoriesSupported) {
          const check = validateProductCompliance({
            name: parsed.data.businessName,
            description: 'Supplier category capability validation',
            category: cat,
          });
          if (!check.valid) {
            throw new ApiHttpError(
              400,
              check.reason?.includes('prohibited') ? 'POLICY_VIOLATION' : 'INVALID_CATEGORY',
              check.reason || 'Unsupported category.',
            );
          }
        }

        const existingSupplier = await db.getDoc(`suppliers/${caller.uid}`, caller.idToken);
        if (existingSupplier) {
          res.status(200).json({ supplier: existingSupplier, created: false });
          return;
        }

        const nowMs = Date.now();
        const supplierDoc: Record<string, unknown> = {
          supplierId: caller.uid,
          ownerUid: caller.uid,
          businessName: parsed.data.businessName,
          contactEmail: parsed.data.contactEmail,
          contactPhone: parsed.data.contactPhone,
          categoriesSupported: parsed.data.categoriesSupported,
          complianceAttestationAccepted: true,
          approvalStatus: 'pending_review',
          reviewedByAdminUid: '',
          reviewNotes: '',
        };

        const activityId = `supact_${nowMs}_${caller.uid.slice(0, 8)}`;
        const logId = `log_${nowMs}_${caller.uid.slice(0, 8)}`;

        await db.commitWrites(
          [
            {
              type: 'create',
              docPath: `suppliers/${caller.uid}`,
              data: supplierDoc,
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `supplierActivity/${activityId}`,
              data: {
                activityId,
                supplierId: caller.uid,
                actorUid: caller.uid,
                action: 'supplier_registered_pending_review',
                summary: `Supplier "${parsed.data.businessName}" submitted application awaiting admin approval.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: 'supplier_application_submitted',
                resourceType: 'supplier',
                resourceId: caller.uid,
                environment: 'sandbox',
                summary: `Supplier application submitted for "${parsed.data.businessName}" (pending_review).`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        const saved = await db.getDoc(`suppliers/${caller.uid}`, caller.idToken);
        res.status(201).json({ supplier: saved ?? supplierDoc, created: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/suppliers/me',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [supplier, myProducts, activity] = await Promise.all([
          db.getDoc(`suppliers/${caller.uid}`, caller.idToken),
          db.runQuery(
            {
              collectionId: 'products',
              filters: [{ field: 'supplierId', op: 'EQUAL', value: caller.uid }],
              limit: 50,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'supplierActivity',
              filters: [{ field: 'supplierId', op: 'EQUAL', value: caller.uid }],
              limit: 30,
            },
            caller.idToken,
          ),
        ]);

        res.status(200).json({
          supplier,
          products: myProducts.map((r) => ({ productId: r.id, ...r.data })),
          activity: activity.map((r) => ({ activityId: r.id, ...r.data })),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/suppliers/products',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = supplierProductCreateSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid supplier product submission.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();

        // Mandatory Admin Approval Gate before product submission
        const supplier = await db.getDoc(`suppliers/${caller.uid}`, caller.idToken);
        if (!supplier || supplier.approvalStatus !== 'approved') {
          throw new ApiHttpError(
            403,
            'SUPPLIER_NOT_APPROVED',
            'Your supplier account must be approved by an administrator before submitting products.',
          );
        }

        const data = parsed.data;
        if (data.suggestedSellingPriceKobo < data.supplierCostKobo) {
          throw new ApiHttpError(
            400,
            'INVALID_PRICING',
            'Suggested selling price must be greater than or equal to supplier cost.',
          );
        }

        const compliance = validateProductCompliance({
          name: data.name,
          description: data.description,
          category: data.category,
          metadata: data.metadata,
        });
        if (!compliance.valid) {
          throw new ApiHttpError(
            400,
            'POLICY_VIOLATION',
            compliance.reason || 'Product rejected by compliance check.',
          );
        }

        const nowMs = Date.now();
        const productId = `sup_prod_${nowMs}_${caller.uid.slice(0, 6)}`;
        const eligibility = isCategoryProOnly(data.category) ? 'pro_only' : 'starter_and_pro';

        const productDoc: Record<string, unknown> = {
          productId,
          name: data.name,
          description: data.description,
          category: data.category,
          imageUrl: data.imageUrl,
          supplierId: caller.uid,
          supplierDisplayName: String(supplier.businessName ?? 'Approved Partner'),
          supplierCostKobo: data.supplierCostKobo,
          suggestedSellingPriceKobo: data.suggestedSellingPriceKobo,
          platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
          availability: data.availability,
          subscriptionEligibility: eligibility,
          fulfilmentMethod: data.fulfilmentMethod,
          estimatedFulfilmentTime: data.estimatedFulfilmentTime,
          status: 'pending_approval',
          isDemoData: false,
        };

        const activityId = `supact_${nowMs}_${caller.uid.slice(0, 8)}`;
        const logId = `log_${nowMs}_${caller.uid.slice(0, 8)}`;

        await db.commitWrites(
          [
            {
              type: 'create',
              docPath: `products/${productId}`,
              data: productDoc,
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `supplierActivity/${activityId}`,
              data: {
                activityId,
                supplierId: caller.uid,
                actorUid: caller.uid,
                action: 'product_submitted_for_review',
                summary: `Submitted product "${data.name}" (${data.category}) awaiting admin approval.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: 'supplier_product_submitted',
                resourceType: 'product',
                resourceId: productId,
                environment: 'sandbox',
                summary: `Approved supplier ${caller.uid} submitted product ${productId} for moderation.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        const saved = await db.getDoc(`products/${productId}`, caller.idToken);
        res.status(201).json({ product: saved ?? productDoc });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/catalog-moderation',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const [suppliers, products] = await Promise.all([
          db.runQuery({ collectionId: 'suppliers', limit: 100 }, caller.idToken),
          db.runQuery({ collectionId: 'products', limit: 100 }, caller.idToken),
        ]);

        res.status(200).json({
          suppliers: suppliers.map((r) => ({ supplierId: r.id, ...r.data })),
          products: products.map((r) => ({ productId: r.id, ...r.data })),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/suppliers/:supplierId/review',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminSupplierReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid supplier review decision.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const supplierId = req.params.supplierId;
        const supplier = await db.getDoc(`suppliers/${supplierId}`, caller.idToken);
        if (!supplier) {
          throw new ApiHttpError(404, 'SUPPLIER_NOT_FOUND', 'Supplier record not found.');
        }

        const reasonText =
          parsed.data.reviewNotes ||
          `Admin ${caller.email} marked supplier ${parsed.data.decision}.`;

        // M11 Phase 1 Fix: Paginated, chunked, resumable supplier suspension with an immediate
        // non-PII barrier (`suspendedSuppliers/{supplierId}`) committed before deactivating listings
        // and verified against remaining active products before returning HTTP 200.
        if (parsed.data.decision === 'suspended') {
          const suspensionResult = await executeSupplierSuspensionCascade({
            db,
            supplierId,
            actorUid: caller.uid,
            actorEmail: caller.email,
            idToken: caller.idToken,
            reasonText,
          });
          const updated = await db.getDoc(`suppliers/${supplierId}`, caller.idToken);
          const payload = {
            supplier: updated,
            barrierActive: suspensionResult.barrierActive,
            suspensionComplete: suspensionResult.complete,
            operationId: suspensionResult.operationId,
            resumed: suspensionResult.resumed,
            alreadySuspended: suspensionResult.alreadySuspended,
            alreadyComplete: suspensionResult.alreadyComplete,
            auditLogSkipped: suspensionResult.auditLogSkipped,
            totalProducts: suspensionResult.totalProducts,
            alreadyDraftCount: suspensionResult.alreadyDraftCount,
            otherStatusCount: suspensionResult.otherStatusCount,
            deactivatedProductCount: suspensionResult.deactivatedProductCount,
            cumulativeDeactivatedCount: suspensionResult.cumulativeDeactivatedCount,
            remainingActiveCount: suspensionResult.remainingActiveCount,
            affectedProductIds: suspensionResult.affectedProductIds,
            pagesScanned: suspensionResult.pagesScanned,
            verificationPagesScanned: suspensionResult.verificationPagesScanned,
            commitCount: suspensionResult.commitCount,
            commitSizes: suspensionResult.commitSizes,
            maxCommitSize: suspensionResult.maxCommitSize,
            retryAttempts: suspensionResult.retryAttempts,
            failedChunkIndex: suspensionResult.failedChunkIndex,
          };

          if (!suspensionResult.complete) {
            res.status(503).json({
              error: {
                code: 'SUPPLIER_SUSPENSION_INCOMPLETE',
                message:
                  suspensionResult.failureReason ||
                  'Supplier suspension barrier is active, but product deactivation did not complete. Retry to resume.',
              },
              ...payload,
            });
            return;
          }

          res.status(200).json(payload);
          return;
        }

        const nowMs = Date.now();
        const updateData = {
          approvalStatus: parsed.data.decision,
          reviewedByAdminUid: caller.uid,
          reviewNotes: reasonText,
        };

        const activityId = `supact_${nowMs}_adm_${supplierId.slice(0, 6)}`;
        const logId = `log_${nowMs}_adm_${supplierId.slice(0, 6)}`;

        const primaryWrites: Parameters<FirestoreClient['commitWrites']>[0] = [
          {
            type: 'update',
            docPath: `suppliers/${supplierId}`,
            data: updateData,
            updateFields: Object.keys(updateData),
            serverTimestamps: ['updatedAt'],
          },
          {
            type: 'create',
            docPath: `supplierActivity/${activityId}`,
            data: {
              activityId,
              supplierId,
              actorUid: caller.uid,
              action: `admin_supplier_${parsed.data.decision}`,
              summary: `Admin ${caller.email} marked supplier ${parsed.data.decision}.`.slice(0, 500),
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
          {
            type: 'create',
            docPath: `auditLogs/${logId}`,
            data: {
              logId,
              actorUid: caller.uid,
              action: `admin_supplier_${parsed.data.decision}`,
              resourceType: 'supplier',
              resourceId: supplierId,
              environment: 'sandbox',
              summary: `Admin reviewed supplier ${supplierId}: ${parsed.data.decision}.`.slice(0, 500),
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
        ];

        // Clear the operational suspension barrier when a supplier is explicitly re-approved.
        // Previously paused `draft` products remain inactive until individually re-reviewed.
        if (parsed.data.decision === 'approved') {
          const existingBarrier = await db.getDoc(`suspendedSuppliers/${supplierId}`, caller.idToken);
          if (existingBarrier) {
            primaryWrites.push({
              type: 'delete',
              docPath: `suspendedSuppliers/${supplierId}`,
            });
          }
        }

        await db.commitWrites(primaryWrites, caller.idToken);

        const updated = await db.getDoc(`suppliers/${supplierId}`, caller.idToken);
        res.status(200).json({
          supplier: updated,
          barrierActive: false,
          deactivatedProductCount: 0,
          affectedProductIds: [],
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/products/:productId/review',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminProductReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid product moderation decision.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const productId = req.params.productId;
        const product = await db.getDoc(`products/${productId}`, caller.idToken);
        if (!product) {
          throw new ApiHttpError(404, 'PRODUCT_NOT_FOUND', 'Product record not found.');
        }

        const nowMs = Date.now();
        const supplierId = String(product.supplierId ?? caller.uid);

        // M11 Phase 1: Re-read owning supplier before activating any product.
        if (parsed.data.decision === 'active') {
          const owningSupplier = await db.getDoc(`suppliers/${supplierId}`, caller.idToken);
          const supplierStatus = String(owningSupplier?.approvalStatus ?? 'missing');
          if (!owningSupplier || supplierStatus !== 'approved') {
            const blockedLogId = `log_${nowMs}_blk_${productId.slice(0, 6)}`;
            await db.commitWrites(
              [
                {
                  type: 'create',
                  docPath: `auditLogs/${blockedLogId}`,
                  data: {
                    logId: blockedLogId,
                    actorUid: caller.uid,
                    action: 'admin_product_activation_blocked',
                    resourceType: 'product',
                    resourceId: productId,
                    environment: 'sandbox',
                    summary: `Blocked activation of product ${productId}: owning supplier ${supplierId} status is "${supplierStatus}".`.slice(0, 500),
                  },
                  serverTimestamps: ['createdAt', 'updatedAt'],
                },
              ],
              caller.idToken,
            );
            throw new ApiHttpError(
              409,
              'SUPPLIER_NOT_APPROVED',
              `Cannot activate product while owning supplier status is "${supplierStatus}". Approve the supplier first.`,
            );
          }

          const compliance = validateProductCompliance({
            name: String(product.name ?? ''),
            description: String(product.description ?? ''),
            category: String(product.category ?? ''),
          });
          if (!compliance.valid) {
            throw new ApiHttpError(
              400,
              'POLICY_VIOLATION',
              compliance.reason || 'Product rejected by catalog compliance policy.',
            );
          }
        }

        const activityId = `supact_${nowMs}_prd_${productId.slice(0, 6)}`;
        const logId = `log_${nowMs}_prd_${productId.slice(0, 6)}`;
        const noteSuffix = parsed.data.reviewNotes ? ` Note: ${parsed.data.reviewNotes}` : '';

        await db.commitWrites(
          [
            {
              type: 'update',
              docPath: `products/${productId}`,
              data: { status: parsed.data.decision },
              updateFields: ['status'],
              serverTimestamps: ['updatedAt'],
            },
            {
              type: 'create',
              docPath: `supplierActivity/${activityId}`,
              data: {
                activityId,
                supplierId,
                actorUid: caller.uid,
                action: `admin_product_${parsed.data.decision}`,
                summary: `Admin marked product "${String(product.name ?? productId)}" as ${parsed.data.decision}.${noteSuffix}`.slice(0, 500),
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: `admin_product_${parsed.data.decision}`,
                resourceType: 'product',
                resourceId: productId,
                environment: 'sandbox',
                summary: `Admin set product ${productId} status -> ${parsed.data.decision}.${noteSuffix}`.slice(0, 500),
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        const updated = await db.getDoc(`products/${productId}`, caller.idToken);
        res.status(200).json({ product: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M5 — ORDER MANAGEMENT, IMMUTABLE KOBO LEDGER & REFUND FOUNDATION
  // =========================================================================

  const checkCallerIsAdmin = async (
    caller: { uid: string; email: string; emailVerified: boolean; idToken: string },
    db: FirestoreClient,
  ): Promise<boolean> => {
    const adminAccess = await evaluateAdminAccess(caller, db);
    return adminAccess.isAdmin;
  };

  router.post(
    '/orders/checkout',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = createOrderCheckoutSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid sandbox order checkout request.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const targetStoreId = parsed.data.storeId || caller.uid;
        const cleanIdempotencyKey = parsed.data.idempotencyKey?.trim() || '';

        const result = await runWithKeyLock(
          checkoutIdempotencyLocks,
          cleanIdempotencyKey ? `${caller.uid}:${cleanIdempotencyKey}` : `${caller.uid}:anon_${Date.now()}`,
          async () => {
            if (cleanIdempotencyKey) {
              const existingOrders = await db.runQuery(
                {
                  collectionId: 'orders',
                  filters: [
                    { field: 'customerUid', op: 'EQUAL', value: caller.uid },
                    { field: 'idempotencyKey', op: 'EQUAL', value: cleanIdempotencyKey },
                  ],
                  limit: 2,
                },
                caller.idToken,
              );
              const matched = existingOrders[0];
              if (matched) {
                const sameProduct = matched.data.productId === parsed.data.productId;
                const sameStore = matched.data.storeId === targetStoreId;
                const sameQty = Number(matched.data.quantity) === parsed.data.quantity;
                const existingSel = matched.data.virtualNumberSelection as
                  | Partial<VirtualNumberOrderSelection>
                  | undefined;
                const sameVn = parsed.data.virtualNumberSelection
                  ? Boolean(existingSel) &&
                    existingSel?.isoCode === parsed.data.virtualNumberSelection.isoCode.toUpperCase() &&
                    existingSel?.serviceCode === parsed.data.virtualNumberSelection.serviceCode
                  : !existingSel;
                if (!sameProduct || !sameStore || !sameQty || !sameVn) {
                  throw new ApiHttpError(
                    409,
                    'IDEMPOTENCY_KEY_CONFLICT',
                    'This checkout idempotencyKey was already used for a different order payload.',
                  );
                }
                return {
                  status: 200,
                  body: {
                    idempotent: true,
                    order: { orderId: matched.id, ...matched.data },
                  },
                };
              }
            }

            const [catalog, storeDoc, rawSub, buyerUserDoc] = await Promise.all([
              loadMergedCatalog(db, caller.idToken),
              db.getDoc(`stores/${targetStoreId}`, caller.idToken),
              db.getDoc(`subscriptions/${targetStoreId}`, caller.idToken),
              db.getDoc(`users/${caller.uid}`, caller.idToken),
            ]);

            const product = catalog.find(
              (p) => p.productId === parsed.data.productId && p.status === 'active',
            );
            if (!product) {
              const rawProduct = await db
                .getDoc(`products/${parsed.data.productId}`, caller.idToken)
                .catch(() => null);
              if (rawProduct && String(rawProduct.status ?? '') === 'active') {
                const suspendedIds = await loadSuspendedSupplierIds(db, caller.idToken);
                if (suspendedIds.has(String(rawProduct.supplierId ?? ''))) {
                  throw new ApiHttpError(
                    409,
                    'SUPPLIER_SUSPENDED',
                    'This product cannot be purchased because its supplier is currently suspended.',
                  );
                }
              }
              throw new ApiHttpError(404, 'PRODUCT_NOT_FOUND', 'Active catalog product not found.');
            }

            const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
            if (entitlements.effectiveStatus === 'expired') {
              throw new ApiHttpError(
                403,
                'SUBSCRIPTION_EXPIRED',
                'Store subscription has expired. New sales are paused until subscription renewal.',
              );
            }
            if (!entitlements.canCreateNewSales || !entitlements.planId) {
              throw new ApiHttpError(
                403,
                'SUBSCRIPTION_INACTIVE',
                'Store owner must verify a Starter or Pro sandbox subscription before accepting orders.',
              );
            }
            if (product.subscriptionEligibility === 'pro_only' && !entitlements.canAccessProCategories) {
              throw new ApiHttpError(
                403,
                'PRO_PLAN_REQUIRED',
                `${product.category} is restricted to Pro stores. Upgrade from Starter to sell this item.`,
              );
            }

            const markupPercent = Number(storeDoc?.defaultMarkupPercent ?? 50);
            const overrides =
              (storeDoc?.productPriceOverrides as Record<string, number> | undefined) ?? {};

            const nowMs = Date.now();
            const orderId = generateOrderId(caller.uid, nowMs);

            let effectiveUnitCostKobo = product.supplierCostKobo;
            let overrideNaira = overrides[product.productId];
            let vnSelectionRecord: VirtualNumberOrderSelection | undefined;

            if (parsed.data.virtualNumberSelection) {
              if (product.category !== 'Virtual numbers') {
                throw new ApiHttpError(
                  400,
                  'INVALID_VIRTUAL_NUMBER_SELECTION',
                  'Country and service selection can only be attached to Virtual numbers products.',
                );
              }
              const vnInput = parsed.data.virtualNumberSelection;
              let avail;
              try {
                avail = await virtualNumbersAdapter.checkAvailability({
                  isoCode: vnInput.isoCode,
                  serviceCode: vnInput.serviceCode,
                  numberType: vnInput.numberType,
                });
              } catch (err) {
                if (err instanceof VirtualNumberSupplierError) {
                  throw new ApiHttpError(err.statusCode, err.code, err.message);
                }
                throw err;
              }
              if (!avail.available || !avail.supplierCostKobo) {
                const status = avail.availabilityStatus === 'unsupported' ? 422 : 409;
                const code =
                  avail.availabilityStatus === 'supplier_integration_pending'
                    ? 'SUPPLIER_INTEGRATION_PENDING'
                    : avail.availabilityStatus === 'temporarily_unavailable'
                      ? 'SUPPLIER_UNAVAILABLE'
                      : 'COUNTRY_SERVICE_UNSUPPORTED';
                throw new ApiHttpError(status, code, avail.statusReason);
              }

              effectiveUnitCostKobo = avail.supplierCostKobo;
              const corridorOverride = overrides[`vn:${avail.isoCode}:${avail.serviceCode}`];
              if (typeof corridorOverride === 'number' && corridorOverride > 0) {
                overrideNaira = corridorOverride;
              }
            }

            const unitSellingPriceKobo = computeResellerPriceKobo({
              supplierCostKobo: effectiveUnitCostKobo,
              markupPercent,
              planId: entitlements.planId,
              overrideNaira,
            });

            let snapshot: OrderFinancialSnapshotKobo;
            try {
              snapshot = computeOrderFinancialSnapshotKobo({
                unitSellingPriceKobo,
                unitCostKobo: effectiveUnitCostKobo,
                quantity: parsed.data.quantity,
                platformFeeRateBps: product.platformFeeRateBps,
              });
            } catch (err) {
              if (err instanceof InsufficientSellingMarginError) {
                throw new ApiHttpError(422, 'INSUFFICIENT_SELLING_MARGIN', err.message);
              }
              throw err;
            }

            if (parsed.data.virtualNumberSelection) {
              const vnInput = parsed.data.virtualNumberSelection;
              const normalizedIso = vnInput.isoCode.trim().toUpperCase();
              const pendingUserOrders = await db.runQuery(
                {
                  collectionId: 'orders',
                  filters: [
                    { field: 'customerUid', op: 'EQUAL', value: caller.uid },
                    { field: 'orderStatus', op: 'EQUAL', value: 'pending_payment' },
                  ],
                  limit: 25,
                },
                caller.idToken,
              );
              for (const pending of pendingUserOrders) {
                const pendingSel = pending.data.virtualNumberSelection as
                  | Partial<VirtualNumberOrderSelection>
                  | undefined;
                if (
                  pending.data.storeId === targetStoreId &&
                  pendingSel?.isoCode === normalizedIso &&
                  pendingSel?.serviceCode === vnInput.serviceCode &&
                  pendingSel?.reservationId
                ) {
                  const resRecord = await virtualNumbersAdapter
                    .handleReservationExpiry({ reservationId: String(pendingSel.reservationId) })
                    .catch(() => null);
                  if (resRecord && resRecord.status === 'reserved') {
                    throw new ApiHttpError(
                      409,
                      'DUPLICATE_VIRTUAL_NUMBER_ALLOCATION',
                      `You already have an active pending reservation for ${normalizedIso} (${vnInput.serviceCode}) on order ${pending.id}. Complete payment or cancel that reservation first.`,
                    );
                  }
                }
              }

              const reserveKey = cleanIdempotencyKey || `ord:${orderId}`;
              try {
                const outcome = await virtualNumbersAdapter.reserveForOrder({
                  orderId,
                  resellerId: targetStoreId,
                  customerUid: caller.uid,
                  isoCode: vnInput.isoCode,
                  serviceCode: vnInput.serviceCode,
                  numberType: vnInput.numberType,
                  quantity: parsed.data.quantity,
                  idempotencyKey: reserveKey,
                });
                vnSelectionRecord = {
                  isoCode: outcome.reservation.isoCode,
                  countryName: outcome.reservation.countryName,
                  dialCode: outcome.reservation.dialCode,
                  serviceCode: outcome.reservation.serviceCode,
                  serviceLabel: outcome.reservation.serviceLabel,
                  numberType: outcome.reservation.numberType,
                  availabilityMode: outcome.reservation.isDemoData ? 'demo_sandbox' : 'live_supplier',
                  reservationId: outcome.reservation.reservationId,
                  demoPreviewIdentifier: outcome.reservation.demoPreviewIdentifier,
                };
              } catch (err) {
                if (err instanceof VirtualNumberSupplierError) {
                  throw new ApiHttpError(err.statusCode, err.code, err.message);
                }
                throw err;
              }
            }

            const storeName = String(storeDoc?.storeName || '').trim() || 'HUSTLE HUB Sandbox Store';
            const storeSlug = String(storeDoc?.storeSlug || '').trim() || 'sandbox-store';
            const customerName =
              parsed.data.customerName ||
              String(buyerUserDoc?.fullName || caller.name || caller.email.split('@')[0] || 'Buyer');

            // M8 Tracking link & referral code attribution
            let attributedLinkId = '';
            let attributedToken = '';
            if (parsed.data.trackingToken && parsed.data.trackingToken.trim()) {
              const cleanToken = parsed.data.trackingToken.trim();
              const linkRows = await db.runQuery(
                {
                  collectionId: 'trackingLinks',
                  filters: [
                    { field: 'token', op: 'EQUAL', value: cleanToken },
                    { field: 'active', op: 'EQUAL', value: true },
                    { field: 'storePublishedStatus', op: 'EQUAL', value: 'active' },
                  ],
                  limit: 5,
                },
                caller.idToken,
              );
              const matchedLink = linkRows.find(
                (r) => r.data.resellerId === targetStoreId && Boolean(r.data.active),
              );
              if (matchedLink) {
                attributedLinkId = matchedLink.id;
                attributedToken = cleanToken;
              }
            }

            let referralCode = '';
            let referrerUid = '';
            let referrerEmail = '';
            if (parsed.data.referralCode && parsed.data.referralCode.trim()) {
              const normalizedCode = parsed.data.referralCode.trim().toUpperCase();
              const codeDoc = await db
                .getDoc(`referralCodes/${normalizedCode}`, caller.idToken)
                .catch(() => null);
              if (!codeDoc || codeDoc.resellerId !== targetStoreId || !codeDoc.active) {
                if (vnSelectionRecord) {
                  await virtualNumbersAdapter
                    .cancelBeforeLiveActivation({
                      orderId,
                      reservationId: vnSelectionRecord.reservationId,
                      reason: 'Checkout validation rejected invalid referral code.',
                    })
                    .catch(() => undefined);
                }
                throw new ApiHttpError(
                  400,
                  'INVALID_REFERRAL_CODE',
                  'Referral code is invalid or inactive for this store.',
                );
              }
              if (
                String(codeDoc.referrerUid) === caller.uid ||
                (typeof codeDoc.referrerEmail === 'string' &&
                  codeDoc.referrerEmail.trim().toLowerCase() === caller.email.trim().toLowerCase())
              ) {
                if (vnSelectionRecord) {
                  await virtualNumbersAdapter
                    .cancelBeforeLiveActivation({
                      orderId,
                      reservationId: vnSelectionRecord.reservationId,
                      reason: 'Checkout validation blocked self-referral.',
                    })
                    .catch(() => undefined);
                }
                throw new ApiHttpError(
                  400,
                  'SELF_REFERRAL_BLOCKED',
                  'Self-referrals are not eligible for referral rewards.',
                );
              }
              referralCode = normalizedCode;
              referrerUid = String(codeDoc.referrerUid);
              referrerEmail = String(codeDoc.referrerEmail || '');
            }

            const orderDoc: Record<string, unknown> = {
              orderId,
              storeId: targetStoreId,
              storeSlug,
              storeName,
              resellerId: targetStoreId,
              customerUid: caller.uid,
              customerName,
              customerEmail: caller.email,
              productId: product.productId,
              productName: vnSelectionRecord
                ? `${product.name} — ${vnSelectionRecord.countryName} (${vnSelectionRecord.serviceLabel})`
                : product.name,
              category: product.category,
              subscriptionEligibility: product.subscriptionEligibility,
              ...snapshot,
              orderStatus: 'pending_payment',
              paymentStatus: 'pending',
              fulfilmentStatus: 'unfulfilled',
              previousOrderStatus: '',
              paymentReference: '',
              fulfilmentReference: '',
              fulfilmentNote: vnSelectionRecord
                ? `Awaiting sandbox payment verification (${vnSelectionRecord.countryName} ${vnSelectionRecord.dialCode} · ${vnSelectionRecord.serviceLabel} · Demo sandbox reservation).`
                : 'Awaiting sandbox payment verification.',
              trackingLinkId: attributedLinkId,
              trackingToken: attributedToken,
              referralCode,
              referrerUid,
              referrerEmail,
              ...(vnSelectionRecord ? { virtualNumberSelection: vnSelectionRecord } : {}),
              ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
              environment: 'sandbox',
              isDemoOrder: vnSelectionRecord
                ? vnSelectionRecord.availabilityMode === 'demo_sandbox'
                : product.isDemoData,
            };

            const logId = `log_${nowMs}_${orderId.slice(-8)}`;
            try {
              await db.commitWrites(
                [
                  {
                    type: 'create',
                    docPath: `orders/${orderId}`,
                    data: orderDoc,
                    serverTimestamps: ['createdAt', 'updatedAt'],
                  },
                  {
                    type: 'create',
                    docPath: `auditLogs/${logId}`,
                    data: {
                      logId,
                      actorUid: caller.uid,
                      action: 'order_created_pending_payment',
                      resourceType: 'order',
                      resourceId: orderId,
                      environment: 'sandbox',
                      summary: `Created sandbox order ${orderId} (${snapshot.quantity}x ${String(orderDoc.productName)}, ${snapshot.totalAmountKobo} kobo).`,
                    },
                    serverTimestamps: ['createdAt', 'updatedAt'],
                  },
                ],
                caller.idToken,
              );
            } catch (err) {
              if (vnSelectionRecord) {
                await virtualNumbersAdapter
                  .recoverFailedAllocation({
                    orderId,
                    reservationId: vnSelectionRecord.reservationId,
                    reason: 'Firestore commit failed during sandbox order creation.',
                  })
                  .catch(() => undefined);
              }
              throw err;
            }

            const saved = await db.getDoc(`orders/${orderId}`, caller.idToken);
            return {
              status: 201,
              body: { idempotent: false, order: saved ?? orderDoc },
            };
          },
        );

        res.status(result.status).json(result.body);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/orders/reseller',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        // Existing orders remain readable even if subscription later expires
        const rows = await db.runQuery(
          {
            collectionId: 'orders',
            filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
            limit: 100,
          },
          caller.idToken,
        );

        const allOrders = rows
          .map((row) => ({ orderId: row.id, ...row.data }) as OrderRecord)
          .sort((a, b) => Date.parse(String(b.createdAt ?? '')) - Date.parse(String(a.createdAt ?? '')));

        const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : 'all';
        const searchQ = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

        const filtered = allOrders.filter((ord) => {
          if (statusParam && statusParam !== 'all') {
            if (statusParam === 'pending' && ord.orderStatus !== 'pending_payment') return false;
            if (
              statusParam === 'processing' &&
              ord.orderStatus !== 'paid' &&
              ord.orderStatus !== 'processing' &&
              ord.orderStatus !== 'fulfilled' &&
              ord.orderStatus !== 'refund_pending'
            ) {
              return false;
            }
            if (statusParam === 'completed' && ord.orderStatus !== 'completed') return false;
            if (statusParam === 'failed' && ord.orderStatus !== 'failed') return false;
            if (statusParam === 'refunded' && ord.orderStatus !== 'refunded') return false;
          }
          if (
            searchQ &&
            !ord.orderId.toLowerCase().includes(searchQ) &&
            !ord.productName.toLowerCase().includes(searchQ) &&
            !ord.customerName.toLowerCase().includes(searchQ) &&
            !ord.customerEmail.toLowerCase().includes(searchQ)
          ) {
            return false;
          }
          return true;
        });

        res.status(200).json({
          orders: filtered,
          summary: summarizeResellerOrdersKobo(allOrders),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/orders/customer',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const rows = await db.runQuery(
          {
            collectionId: 'orders',
            filters: [{ field: 'customerUid', op: 'EQUAL', value: caller.uid }],
            limit: 100,
          },
          caller.idToken,
        );

        const orders = rows
          .map((row) => ({ orderId: row.id, ...row.data }) as OrderRecord)
          .sort((a, b) => Date.parse(String(b.createdAt ?? '')) - Date.parse(String(a.createdAt ?? '')));

        res.status(200).json({ orders });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/orders/:orderId',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const order = await db.getDoc(`orders/${req.params.orderId}`, caller.idToken);
        if (!order) {
          throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
        }

        const isAdminCaller = await checkCallerIsAdmin(caller, db);
        if (
          order.customerUid !== caller.uid &&
          order.resellerId !== caller.uid &&
          !isAdminCaller
        ) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN_ORDER_ACCESS',
            'You are not authorized to inspect this order record.',
          );
        }

        res.status(200).json({ order: { orderId: req.params.orderId, ...order } });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/orders/:orderId/verify-payment',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = verifyOrderPaymentSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid payment verification payload.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const orderId = req.params.orderId;
        const order = await db.getDoc(`orders/${orderId}`, caller.idToken);
        if (!order) {
          throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
        }

        const isAdminCaller = await checkCallerIsAdmin(caller, db);
        if (
          order.customerUid !== caller.uid &&
          order.resellerId !== caller.uid &&
          !isAdminCaller
        ) {
          throw new ApiHttpError(403, 'FORBIDDEN_ORDER_ACCESS', 'Not authorized for this order.');
        }

        const currentStatus = String(order.orderStatus ?? '') as OrderStatus;
        if (currentStatus === 'paid' && parsed.data.simulatedOutcome === 'paid') {
          res.status(200).json({ idempotent: true, order: { orderId, ...order } });
          return;
        }

        const targetStatus: OrderStatus = parsed.data.simulatedOutcome === 'paid' ? 'paid' : 'failed';
        if (!canTransitionOrderStatus(currentStatus, targetStatus)) {
          throw new ApiHttpError(
            409,
            'INVALID_ORDER_TRANSITION',
            `Cannot verify payment when order is in "${currentStatus}" status.`,
          );
        }

        const nowMs = Date.now();
        const paymentReference = `HH-ORDPAY-${nowMs.toString(36).toUpperCase()}`;
        const vnSelection = order.virtualNumberSelection as
          | Partial<VirtualNumberOrderSelection>
          | undefined;
        let reservationState: unknown = null;
        if (vnSelection?.reservationId) {
          try {
            reservationState = await virtualNumbersAdapter.handlePaymentStateTransition({
              orderId,
              reservationId: String(vnSelection.reservationId),
              paymentState: targetStatus === 'paid' ? 'paid' : 'failed',
              paymentReference,
            });
          } catch (err) {
            if (err instanceof VirtualNumberSupplierError) {
              throw new ApiHttpError(err.statusCode, err.code, err.message);
            }
            throw err;
          }
        }

        const paymentStatus: OrderPaymentStatus = targetStatus === 'paid' ? 'paid' : 'failed';
        const fulfilmentStatus: FulfilmentStatus = targetStatus === 'paid' ? 'queued' : 'failed';
        const fulfilmentNote =
          targetStatus === 'paid'
            ? vnSelection?.reservationId
              ? `Sandbox payment verified. Virtual number sandbox demo allocation recorded (${vnSelection.demoPreviewIdentifier || vnSelection.reservationId}); live carrier provisioning is not active.`
              : 'Sandbox payment verified. Order queued for reseller fulfilment.'
            : 'Sandbox payment marked as failed.';

        const updateData = {
          orderStatus: targetStatus,
          paymentStatus,
          fulfilmentStatus,
          paymentReference,
          fulfilmentNote,
        };

        const logId = `log_${nowMs}_${orderId.slice(-8)}`;
        const writes: FirestoreCommitWrite[] = [
          {
            type: 'update',
            docPath: `orders/${orderId}`,
            data: updateData,
            updateFields: Object.keys(updateData),
            serverTimestamps: ['updatedAt'],
          },
          {
            type: 'create',
            docPath: `auditLogs/${logId}`,
            data: {
              logId,
              actorUid: caller.uid,
              action: `order_payment_${targetStatus}`,
              resourceType: 'order',
              resourceId: orderId,
              environment: 'sandbox',
              summary: `Sandbox order ${orderId} payment ${targetStatus} (${paymentReference}).`,
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
        ];

        if (targetStatus === 'paid') {
          const payDocId = `lgr_pay_${orderId}`;
          const existingPayLedger = await db.getDoc(`ledgerTransactions/${payDocId}`, caller.idToken).catch(() => null);
          if (!existingPayLedger) {
            const paidOrderSnapshot = {
              ...(order as unknown as OrderRecord),
              orderId,
              orderStatus: 'paid',
              paymentStatus: 'paid',
            } as OrderRecord;
            const ledgerTx = buildOrderPaymentLedgerTransaction({
              order: paidOrderSnapshot,
              actorUid: caller.uid,
              occurredAtIso: new Date(nowMs).toISOString(),
            });
            ledgerTx.transactionId = payDocId;
            writes.push({
              type: 'create',
              docPath: `ledgerTransactions/${payDocId}`,
              data: ledgerTx as unknown as Record<string, unknown>,
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }
        }

        await db.commitWrites(writes, caller.idToken);

        const updated = await db.getDoc(`orders/${orderId}`, caller.idToken);
        res.status(200).json({
          idempotent: false,
          order: updated,
          ...(reservationState ? { virtualNumberReservation: reservationState } : {}),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/orders/:orderId/transition',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = transitionOrderSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid order status transition payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const orderId = req.params.orderId;
        const order = await db.getDoc(`orders/${orderId}`, caller.idToken);
        if (!order) {
          throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
        }

        const isAdminCaller = await checkCallerIsAdmin(caller, db);
        if (order.resellerId !== caller.uid && !isAdminCaller) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN_ORDER_TRANSITION',
            'Only the store reseller or an administrator can advance fulfilment status.',
          );
        }

        const currentStatus = String(order.orderStatus ?? '') as OrderStatus;
        const targetStatus = parsed.data.targetStatus as OrderStatus;
        if (!canTransitionOrderStatus(currentStatus, targetStatus)) {
          throw new ApiHttpError(
            409,
            'INVALID_ORDER_TRANSITION',
            `Invalid order status transition from "${currentStatus}" to "${targetStatus}".`,
          );
        }

        if (
          (targetStatus === 'processing' || targetStatus === 'fulfilled' || targetStatus === 'completed') &&
          order.paymentStatus !== 'paid'
        ) {
          throw new ApiHttpError(
            409,
            'UNPAID_ORDER_CANNOT_FULFIL',
            'Unpaid orders cannot be moved into processing, fulfilled, or completed states.',
          );
        }

        const nowMs = Date.now();
        const fulfilmentStatus: FulfilmentStatus =
          targetStatus === 'processing'
            ? 'queued'
            : targetStatus === 'fulfilled' || targetStatus === 'completed'
              ? 'delivered'
              : 'failed';
        const fulfilmentReference =
          String(order.fulfilmentReference || '').trim() ||
          (targetStatus === 'fulfilled' || targetStatus === 'completed'
            ? `HH-FUL-${nowMs.toString(36).toUpperCase()}`
            : '');
        const fulfilmentNote =
          parsed.data.fulfilmentNote ||
          (targetStatus === 'completed'
            ? 'Order completed (sandbox digital delivery confirmed).'
            : targetStatus === 'fulfilled'
              ? 'Sandbox digital fulfilment reference issued.'
              : targetStatus === 'processing'
                ? 'Order accepted for sandbox fulfilment.'
                : 'Order marked failed by store operator.');

        const updateData = {
          orderStatus: targetStatus,
          fulfilmentStatus,
          fulfilmentReference,
          fulfilmentNote,
        };

        const vnSelection = order.virtualNumberSelection as
          | Partial<VirtualNumberOrderSelection>
          | undefined;
        if (targetStatus === 'failed' && vnSelection?.reservationId) {
          await virtualNumbersAdapter
            .recoverFailedAllocation({
              orderId,
              reservationId: String(vnSelection.reservationId),
              reason: fulfilmentNote,
              nowMs,
            })
            .catch(() => undefined);
        }

        const logId = `log_${nowMs}_${orderId.slice(-8)}`;
        const writes: FirestoreCommitWrite[] = [
          {
            type: 'update',
            docPath: `orders/${orderId}`,
            data: updateData,
            updateFields: Object.keys(updateData),
            serverTimestamps: ['updatedAt'],
          },
          {
            type: 'create',
            docPath: `auditLogs/${logId}`,
            data: {
              logId,
              actorUid: caller.uid,
              action: `order_status_${targetStatus}`,
              resourceType: 'order',
              resourceId: orderId,
              environment: 'sandbox',
              summary: `Order ${orderId} transitioned ${currentStatus} -> ${targetStatus}.`,
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
        ];

        // Idempotent M6 earnings settlement when order reaches 'completed'
        if (targetStatus === 'completed' && Number(order.resellerEarningsKobo ?? 0) > 0) {
          const payDocId = `lgr_pay_${orderId}`;
          const stlDocId = `lgr_stl_${orderId}`;
          const [existingPayTx, existingStlTx] = await Promise.all([
            db.getDoc(`ledgerTransactions/${payDocId}`, caller.idToken).catch(() => null),
            db.getDoc(`ledgerTransactions/${stlDocId}`, caller.idToken).catch(() => null),
          ]);
          const completedSnapshot = {
            ...(order as unknown as OrderRecord),
            orderId,
            orderStatus: 'completed',
            paymentStatus: 'paid',
          } as OrderRecord;

          if (!existingPayTx) {
            const payTx = buildOrderPaymentLedgerTransaction({
              order: completedSnapshot,
              actorUid: caller.uid,
              occurredAtIso: String(order.createdAt || new Date(nowMs).toISOString()),
            });
            payTx.transactionId = payDocId;
            writes.push({
              type: 'create',
              docPath: `ledgerTransactions/${payDocId}`,
              data: payTx as unknown as Record<string, unknown>,
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }

          if (!existingStlTx) {
            const settleTx = buildOrderSettlementLedgerTransaction({
              order: completedSnapshot,
              actorUid: caller.uid,
              occurredAtIso: new Date(nowMs).toISOString(),
            });
            settleTx.transactionId = stlDocId;
            writes.push({
              type: 'create',
              docPath: `ledgerTransactions/${stlDocId}`,
              data: settleTx as unknown as Record<string, unknown>,
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }

          // M8 referral reward qualification check when order completes
          const ordReferralCode = String(order.referralCode ?? '').trim();
          const ordReferrerUid = String(order.referrerUid ?? '').trim();
          if (ordReferralCode && ordReferrerUid) {
            const refDocId = `ref_${orderId}`;
            const [existingRef, refCfgDoc, priorRefs] = await Promise.all([
              db.getDoc(`referrals/${refDocId}`, caller.idToken).catch(() => null),
              db.getDoc(`referralConfigs/${String(order.resellerId)}`, caller.idToken).catch(() => null),
              db.runQuery(
                {
                  collectionId: 'referrals',
                  filters: [{ field: 'resellerId', op: 'EQUAL', value: String(order.resellerId) }],
                  limit: 100,
                },
                caller.idToken,
              ),
            ]);
            if (!existingRef && refCfgDoc) {
              const cfg = {
                resellerId: String(order.resellerId),
                ...(refCfgDoc as unknown as Omit<ReferralConfigRecord, 'resellerId'>),
              } as ReferralConfigRecord;
              const hasPrior = priorRefs.some(
                (r) =>
                  r.data.referredCustomerUid === String(order.customerUid) &&
                  r.data.status === 'qualified',
              );
              const qual = validateReferralQualification({
                config: cfg,
                referrerUid: ordReferrerUid,
                referrerEmail: String(order.referrerEmail ?? ''),
                customerUid: String(order.customerUid ?? ''),
                customerEmail: String(order.customerEmail ?? ''),
                orderStatus: 'completed',
                paymentStatus: 'paid',
                orderTotalAmountKobo: Number(order.totalAmountKobo ?? 0),
                orderResellerEarningsKobo: Number(order.resellerEarningsKobo ?? 0),
                hasPriorReferralForCustomerInStore: hasPrior,
              });
              const refRecord: ReferralRecord = {
                referralId: refDocId,
                resellerId: String(order.resellerId),
                orderId,
                referrerUid: ordReferrerUid,
                referrerEmail: String(order.referrerEmail ?? ''),
                referredCustomerUid: String(order.customerUid ?? ''),
                referredCustomerEmail: String(order.customerEmail ?? ''),
                referralCode: ordReferralCode,
                rewardAmountKobo: qual.qualified ? qual.rewardAmountKobo : 0,
                orderEarningsKobo: Math.trunc(Number(order.resellerEarningsKobo ?? 0)),
                status: qual.qualified ? 'qualified' : 'rejected_abuse',
                rejectionReason: qual.qualified ? '' : (qual.reason || 'Not eligible'),
                createdAt: new Date(nowMs).toISOString(),
              };
              writes.push({
                type: 'create',
                docPath: `referrals/${refDocId}`,
                data: refRecord as unknown as Record<string, unknown>,
                serverTimestamps: ['createdAt', 'updatedAt'],
              });
            }
          }
        }

        await db.commitWrites(writes, caller.idToken);

        const updated = await db.getDoc(`orders/${orderId}`, caller.idToken);
        res.status(200).json({ order: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/orders/:orderId/virtual-number/cancel',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = virtualNumberCancelSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid cancellation reason.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const orderId = req.params.orderId;
        const order = await db.getDoc(`orders/${orderId}`, caller.idToken);
        if (!order) {
          throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
        }

        const isAdminCaller = await checkCallerIsAdmin(caller, db);
        if (
          order.customerUid !== caller.uid &&
          order.resellerId !== caller.uid &&
          !isAdminCaller
        ) {
          throw new ApiHttpError(403, 'FORBIDDEN_ORDER_ACCESS', 'Not authorized for this order.');
        }

        const vnSelection = order.virtualNumberSelection as
          | Partial<VirtualNumberOrderSelection>
          | undefined;
        if (!vnSelection?.reservationId) {
          throw new ApiHttpError(
            400,
            'NOT_A_VIRTUAL_NUMBER_ORDER',
            'This order has no Virtual Number reservation to cancel.',
          );
        }

        const currentStatus = String(order.orderStatus ?? '') as OrderStatus;
        if (currentStatus !== 'pending_payment' && currentStatus !== 'paid') {
          throw new ApiHttpError(
            409,
            'CANNOT_CANCEL_AFTER_PROCESSING',
            `Virtual number cancellation is only allowed before fulfilment processing (current status: "${currentStatus}").`,
          );
        }

        let cancelledReservation;
        try {
          cancelledReservation = await virtualNumbersAdapter.cancelBeforeLiveActivation({
            orderId,
            reservationId: String(vnSelection.reservationId),
            reason: parsed.data.reason,
          });
        } catch (err) {
          if (err instanceof VirtualNumberSupplierError) {
            throw new ApiHttpError(err.statusCode, err.code, err.message);
          }
          throw err;
        }

        const nowMs = Date.now();
        const logId = `log_${nowMs}_${orderId.slice(-6)}_vncxl`;
        const orderUpdate =
          currentStatus === 'pending_payment'
            ? {
                orderStatus: 'failed',
                paymentStatus: 'failed',
                fulfilmentStatus: 'cancelled',
                fulfilmentNote: `Virtual number reservation cancelled prior to live activation: ${parsed.data.reason}`,
              }
            : {
                orderStatus: 'failed',
                fulfilmentStatus: 'cancelled',
                fulfilmentNote: `Virtual number reservation released before live activation: ${parsed.data.reason}`,
              };

        await db.commitWrites(
          [
            {
              type: 'update',
              docPath: `orders/${orderId}`,
              data: orderUpdate,
              updateFields: Object.keys(orderUpdate),
              serverTimestamps: ['updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: 'virtual_number_reservation_cancelled',
                resourceType: 'order',
                resourceId: orderId,
                environment: 'sandbox',
                summary: `Cancelled sandbox reservation ${vnSelection.reservationId} prior to live activation.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        const updatedOrder = await db.getDoc(`orders/${orderId}`, caller.idToken);
        res.status(200).json({
          order: updatedOrder,
          reservation: cancelledReservation,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/orders/:orderId/refunds',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = createRefundRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Refund reason (minimum 5 characters) is required.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const orderId = req.params.orderId;
        const result = await runWithKeyLock(refundDocLocks, `order:${orderId}`, async () => {
          const orderMeta = await readDocWithMeta(db, `orders/${orderId}`, caller.idToken);
          if (!orderMeta) {
            throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
          }
          const order = orderMeta.data;

          const isAdminCaller = await checkCallerIsAdmin(caller, db);
          if (
            order.customerUid !== caller.uid &&
            order.resellerId !== caller.uid &&
            !isAdminCaller
          ) {
            throw new ApiHttpError(
              403,
              'FORBIDDEN_REFUND_REQUEST',
              'Not authorized to request a refund for this order.',
            );
          }

          const currentStatus = String(order.orderStatus ?? '') as OrderStatus;
          const currentPayment = String(order.paymentStatus ?? '') as OrderPaymentStatus;
          if (!isOrderEligibleForRefund({ orderStatus: currentStatus, paymentStatus: currentPayment })) {
            throw new ApiHttpError(
              409,
              'REFUND_NOT_ALLOWED',
              `Cannot request refund when order is in "${currentStatus}" / "${currentPayment}" state.`,
            );
          }

          const nowMs = Date.now();
          const refundId = generateRefundId(orderId, nowMs);
          const refundDoc: Record<string, unknown> = {
            refundId,
            orderId,
            storeId: String(order.storeId),
            resellerId: String(order.resellerId),
            customerUid: String(order.customerUid),
            initiatingUid: caller.uid,
            refundReason: parsed.data.refundReason,
            refundAmountKobo: Number(order.totalAmountKobo),
            currency: 'NGN',
            refundStatus: 'requested',
            reviewedByAdminUid: '',
            reviewNotes: '',
            environment: 'sandbox',
            livePayoutExecuted: false,
          };

          const orderUpdate = {
            orderStatus: 'refund_pending',
            previousOrderStatus: currentStatus,
          };

          const logId = `log_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
          await db.commitWrites(
            [
              {
                type: 'create',
                docPath: `refunds/${refundId}`,
                data: refundDoc,
                serverTimestamps: ['createdAt', 'updatedAt'],
              },
              {
                type: 'update',
                docPath: `orders/${orderId}`,
                data: orderUpdate,
                updateFields: Object.keys(orderUpdate),
                serverTimestamps: ['updatedAt'],
                expectedUpdateTime: orderMeta.updateTime,
              },
              {
                type: 'create',
                docPath: `auditLogs/${logId}`,
                data: {
                  logId,
                  actorUid: caller.uid,
                  action: 'refund_requested',
                  resourceType: 'refund',
                  resourceId: refundId,
                  environment: 'sandbox',
                  summary: `Refund ${refundId} requested on order ${orderId} for ${Number(order.totalAmountKobo)} kobo.`,
                },
                serverTimestamps: ['createdAt', 'updatedAt'],
              },
            ],
            caller.idToken,
          );

          const [savedRefund, savedOrder] = await Promise.all([
            db.getDoc(`refunds/${refundId}`, caller.idToken),
            db.getDoc(`orders/${orderId}`, caller.idToken),
          ]);

          return { refund: savedRefund ?? refundDoc, order: savedOrder };
        });

        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/refunds',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const [refunds, orders, auditLogs] = await Promise.all([
          db.runQuery({ collectionId: 'refunds', limit: 100 }, caller.idToken),
          db.runQuery({ collectionId: 'orders', limit: 100 }, caller.idToken),
          db.runQuery({ collectionId: 'auditLogs', limit: 100 }, caller.idToken),
        ]);

        res.status(200).json({
          refunds: refunds.map((r) => ({ refundId: r.id, ...r.data })),
          orders: orders.map((r) => ({ orderId: r.id, ...r.data })),
          auditLogs: auditLogs
            .map((r) => ({ logId: r.id, ...r.data }))
            .sort((a, b) => Date.parse(String((b as { createdAt?: string }).createdAt ?? '')) - Date.parse(String((a as { createdAt?: string }).createdAt ?? ''))),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/refunds/:refundId/review',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminRefundReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid refund review decision.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const refundId = req.params.refundId;
        const result = await runWithKeyLock(refundDocLocks, `refund:${refundId}`, async () => {
          const refundMeta = await readDocWithMeta(db, `refunds/${refundId}`, caller.idToken);
          if (!refundMeta) {
            throw new ApiHttpError(404, 'REFUND_NOT_FOUND', 'Refund request not found.');
          }
          const refund = refundMeta.data;
          if (refund.refundStatus !== 'requested') {
            throw new ApiHttpError(
              409,
              'REFUND_ALREADY_REVIEWED',
              `Refund is already in "${String(refund.refundStatus)}" state.`,
            );
          }

          const orderId = String(refund.orderId);
          const orderMeta = await readDocWithMeta(db, `orders/${orderId}`, caller.idToken);
          if (!orderMeta) {
            throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Linked order record not found.');
          }
          const order = orderMeta.data;

          const isApproved = parsed.data.decision === 'approved_recorded';
          const restoredStatus =
            (order.previousOrderStatus as OrderStatus) || 'completed';
          const orderUpdate: Record<string, unknown> = isApproved
            ? {
                orderStatus: 'refunded',
                paymentStatus: 'refunded',
                fulfilmentStatus: 'cancelled',
                fulfilmentNote: 'Sandbox refund approved and recorded in ledger (no live bank payout).',
              }
            : {
                orderStatus: restoredStatus,
                previousOrderStatus: '',
              };

          const refundUpdate = {
            refundStatus: parsed.data.decision,
            reviewedByAdminUid: caller.uid,
            reviewNotes: parsed.data.reviewNotes,
          };

          const nowMs = Date.now();
          const logId = `log_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
          const writes: FirestoreCommitWrite[] = [
            {
              type: 'update',
              docPath: `refunds/${refundId}`,
              data: refundUpdate,
              updateFields: Object.keys(refundUpdate),
              serverTimestamps: ['updatedAt'],
              expectedUpdateTime: refundMeta.updateTime,
            },
            {
              type: 'update',
              docPath: `orders/${orderId}`,
              data: orderUpdate,
              updateFields: Object.keys(orderUpdate),
              serverTimestamps: ['updatedAt'],
              expectedUpdateTime: orderMeta.updateTime,
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: `admin_refund_${parsed.data.decision}`,
                resourceType: 'refund',
                resourceId: refundId,
                environment: 'sandbox',
                summary: `Admin reviewed refund ${refundId} on order ${orderId}: ${parsed.data.decision} (sandbox ledger only).`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ];

          if (isApproved) {
            const payDocId = `lgr_pay_${orderId}`;
            const stlDocId = `lgr_stl_${orderId}`;
            const revDocId = `lgr_rev_${orderId}`;
            const [existingPayTx, existingStlTx, existingRevTx] = await Promise.all([
              db.getDoc(`ledgerTransactions/${payDocId}`, caller.idToken).catch(() => null),
              db.getDoc(`ledgerTransactions/${stlDocId}`, caller.idToken).catch(() => null),
              db.getDoc(`ledgerTransactions/${revDocId}`, caller.idToken).catch(() => null),
            ]);
            const orderSnapshot = {
              ...(order as unknown as OrderRecord),
              orderId,
            } as OrderRecord;

            if (!existingPayTx) {
              const payTx = buildOrderPaymentLedgerTransaction({
                order: orderSnapshot,
                actorUid: caller.uid,
                occurredAtIso: String(order.createdAt || new Date(nowMs).toISOString()),
              });
              payTx.transactionId = payDocId;
              writes.push({
                type: 'create',
                docPath: `ledgerTransactions/${payDocId}`,
                data: payTx as unknown as Record<string, unknown>,
                serverTimestamps: ['createdAt', 'updatedAt'],
              });
            }

            if (!existingRevTx) {
              const revTx = buildOrderRefundReversalLedgerTransaction({
                order: orderSnapshot,
                actorUid: caller.uid,
                alreadySettled: Boolean(existingStlTx),
                originalTransactionId: payDocId,
                occurredAtIso: new Date(nowMs).toISOString(),
              });
              revTx.transactionId = revDocId;
              writes.push({
                type: 'create',
                docPath: `ledgerTransactions/${revDocId}`,
                data: revTx as unknown as Record<string, unknown>,
                serverTimestamps: ['createdAt', 'updatedAt'],
              });
            }

            const refDocId = `ref_${orderId}`;
            const existingRef = await db.getDoc(`referrals/${refDocId}`, caller.idToken).catch(() => null);
            if (existingRef && existingRef.status !== 'reversed_refund') {
              writes.push({
                type: 'update',
                docPath: `referrals/${refDocId}`,
                data: {
                  status: 'reversed_refund',
                  rewardAmountKobo: 0,
                  rejectionReason: 'Order refunded — referral reward excluded.',
                },
                updateFields: ['status', 'rewardAmountKobo', 'rejectionReason'],
                serverTimestamps: ['updatedAt'],
              });
            }
          }

            if (isApproved) {
              const vnSelection = order.virtualNumberSelection as
                | Partial<VirtualNumberOrderSelection>
                | undefined;
              if (vnSelection?.reservationId) {
                await virtualNumbersAdapter
                  .cancelBeforeLiveActivation({
                    orderId,
                    reservationId: String(vnSelection.reservationId),
                    reason: 'Refund approved prior to live virtual number activation.',
                  })
                  .catch(() => undefined);
              }
            }

            await db.commitWrites(writes, caller.idToken);

          const [updatedRefund, updatedOrder] = await Promise.all([
            db.getDoc(`refunds/${refundId}`, caller.idToken),
            db.getDoc(`orders/${orderId}`, caller.idToken),
          ]);

          return { refund: updatedRefund, order: updatedOrder };
        });

        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M6 — FINANCIAL LEDGER, SETTLEMENT & MONTHLY STATEMENTS (SANDBOX MODE)
  // =========================================================================

  const syncResellerOrdersToLedger = async (
    resellerId: string,
    idToken: string,
    db: FirestoreClient,
  ): Promise<{
    orders: OrderRecord[];
    transactions: LedgerTransactionRecord[];
  }> => {
    const [orderRows, ledgerRows] = await Promise.all([
      db.runQuery(
        {
          collectionId: 'orders',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: resellerId }],
          limit: 100,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'ledgerTransactions',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: resellerId }],
          limit: 200,
        },
        idToken,
      ),
    ]);

    const orders = orderRows.map((r) => ({ orderId: r.id, ...r.data }) as OrderRecord);
    const transactions = ledgerRows.map(
      (r) => ({ transactionId: r.id, ...r.data }) as LedgerTransactionRecord,
    );
    const existingIds = new Set(transactions.map((t) => t.transactionId));
    const backfillWrites: FirestoreCommitWrite[] = [];
    const newlyCreated: LedgerTransactionRecord[] = [];

    for (const order of orders) {
      const paidStates = new Set([
        'paid',
        'processing',
        'fulfilled',
        'completed',
        'refund_pending',
        'refunded',
      ]);
      if (!paidStates.has(order.orderStatus) && order.paymentStatus !== 'paid' && order.paymentStatus !== 'refunded') {
        continue;
      }

      const payDocId = `lgr_pay_${order.orderId}`;
      if (!existingIds.has(payDocId)) {
        const payTx = buildOrderPaymentLedgerTransaction({
          order,
          actorUid: resellerId,
          occurredAtIso: order.createdAt || new Date().toISOString(),
        });
        payTx.transactionId = payDocId;
        existingIds.add(payDocId);
        newlyCreated.push(payTx);
        backfillWrites.push({
          type: 'create',
          docPath: `ledgerTransactions/${payDocId}`,
          data: payTx as unknown as Record<string, unknown>,
          serverTimestamps: ['createdAt', 'updatedAt'],
        });
      }

      const stlDocId = `lgr_stl_${order.orderId}`;
      const wasSettledPreviously =
        existingIds.has(stlDocId) ||
        (order.orderStatus === 'completed' && order.resellerEarningsKobo > 0);
      if (
        order.orderStatus === 'completed' &&
        order.paymentStatus === 'paid' &&
        order.resellerEarningsKobo > 0 &&
        !existingIds.has(stlDocId)
      ) {
        const stlTx = buildOrderSettlementLedgerTransaction({
          order,
          actorUid: resellerId,
          occurredAtIso: order.updatedAt || order.createdAt || new Date().toISOString(),
        });
        stlTx.transactionId = stlDocId;
        existingIds.add(stlDocId);
        newlyCreated.push(stlTx);
        backfillWrites.push({
          type: 'create',
          docPath: `ledgerTransactions/${stlDocId}`,
          data: stlTx as unknown as Record<string, unknown>,
          serverTimestamps: ['createdAt', 'updatedAt'],
        });
      }

      const revDocId = `lgr_rev_${order.orderId}`;
      if (order.orderStatus === 'refunded' && !existingIds.has(revDocId)) {
        const revTx = buildOrderRefundReversalLedgerTransaction({
          order,
          actorUid: resellerId,
          alreadySettled: wasSettledPreviously && existingIds.has(stlDocId),
          originalTransactionId: payDocId,
          occurredAtIso: order.updatedAt || new Date().toISOString(),
        });
        revTx.transactionId = revDocId;
        existingIds.add(revDocId);
        newlyCreated.push(revTx);
        backfillWrites.push({
          type: 'create',
          docPath: `ledgerTransactions/${revDocId}`,
          data: revTx as unknown as Record<string, unknown>,
          serverTimestamps: ['createdAt', 'updatedAt'],
        });
      }
    }

    if (backfillWrites.length > 0) {
      await db.commitWrites(backfillWrites, idToken);
    }

    const combined = [...transactions, ...newlyCreated].sort(
      (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
    );
    return { orders, transactions: combined };
  };

  router.get(
    '/ledger/wallet',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const { orders, transactions } = await syncResellerOrdersToLedger(
          caller.uid,
          caller.idToken,
          db,
        );
        const currentMonthKey = getMonthKeyFromIso(new Date().toISOString());
        const wallet = computeWalletSummaryFromLedger(transactions, currentMonthKey);
        const currentMonthStatement = computeMonthlyStatementFromLedger(
          transactions,
          currentMonthKey,
        );
        const productBreakdown = computeProductEarningsBreakdown(orders);

        res.status(200).json({
          sandboxMode: true,
          environment: 'sandbox',
          currency: 'NGN',
          wallet,
          currentMonthStatement,
          productBreakdown,
          recentTransactions: transactions.slice(0, 15),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/ledger/transactions',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const { transactions } = await syncResellerOrdersToLedger(
          caller.uid,
          caller.idToken,
          db,
        );
        const filter = (
          typeof req.query.filter === 'string' ? req.query.filter.trim().toLowerCase() : 'all'
        ) as LedgerFilterCategory;
        const searchQ =
          typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

        const byCategory = filterLedgerTransactions(transactions, filter);
        const filtered = searchQ
          ? byCategory.filter(
              (tx) =>
                tx.transactionId.toLowerCase().includes(searchQ) ||
                tx.description.toLowerCase().includes(searchQ) ||
                tx.orderId.toLowerCase().includes(searchQ) ||
                tx.withdrawalId.toLowerCase().includes(searchQ),
            )
          : byCategory;

        res.status(200).json({
          sandboxMode: true,
          transactions: filtered,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/ledger/statements',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const { transactions } = await syncResellerOrdersToLedger(
          caller.uid,
          caller.idToken,
          db,
        );

        const defaultMonth = getMonthKeyFromIso(new Date().toISOString());
        const rawMonth =
          typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month.trim())
            ? req.query.month.trim()
            : defaultMonth;

        const statement = computeMonthlyStatementFromLedger(transactions, rawMonth);
        const availableMonths = Array.from(
          new Set([defaultMonth, ...transactions.map((t) => t.monthKey)]),
        )
          .sort()
          .reverse();

        res.status(200).json({
          sandboxMode: true,
          statement,
          availableMonths,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/ledger/reconcile',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [{ orders, transactions }, wdRows] = await Promise.all([
          syncResellerOrdersToLedger(caller.uid, caller.idToken, db),
          db.runQuery(
            {
              collectionId: 'withdrawals',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 100,
            },
            caller.idToken,
          ),
        ]);
        const withdrawals = wdRows.map(
          (r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord,
        );
        const reconciliation = reconcileResellerLedger({
          resellerId: caller.uid,
          orders,
          transactions,
          withdrawals,
        });
        res.status(200).json({
          sandboxMode: true,
          resellerId: caller.uid,
          reconciliation,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/ledger/settle/:orderId',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const orderId = req.params.orderId;
        const order = await db.getDoc(`orders/${orderId}`, caller.idToken);
        if (!order) {
          throw new ApiHttpError(404, 'ORDER_NOT_FOUND', 'Order record not found.');
        }

        const isAdminCaller = await checkCallerIsAdmin(caller, db);
        if (order.resellerId !== caller.uid && !isAdminCaller) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN_LEDGER_ACCESS',
            'You are not authorized to settle another reseller’s order.',
          );
        }

        if (order.orderStatus !== 'completed' || order.paymentStatus !== 'paid') {
          throw new ApiHttpError(
            409,
            'ORDER_NOT_SETTLEABLE',
            `Order "${orderId}" in status "${String(order.orderStatus)}" is not eligible for settlement.`,
          );
        }

        const stlDocId = `lgr_stl_${orderId}`;
        const existingSettlement = await db
          .getDoc(`ledgerTransactions/${stlDocId}`, caller.idToken)
          .catch(() => null);
        if (existingSettlement) {
          res.status(200).json({ idempotent: true, transaction: existingSettlement });
          return;
        }

        const payDocId = `lgr_pay_${orderId}`;
        const existingPay = await db
          .getDoc(`ledgerTransactions/${payDocId}`, caller.idToken)
          .catch(() => null);

        const orderRecord = { ...(order as unknown as OrderRecord), orderId } as OrderRecord;
        const nowIso = new Date().toISOString();
        const writes: FirestoreCommitWrite[] = [];

        if (!existingPay) {
          const payTx = buildOrderPaymentLedgerTransaction({
            order: orderRecord,
            actorUid: caller.uid,
            occurredAtIso: orderRecord.createdAt || nowIso,
          });
          payTx.transactionId = payDocId;
          writes.push({
            type: 'create',
            docPath: `ledgerTransactions/${payDocId}`,
            data: payTx as unknown as Record<string, unknown>,
            serverTimestamps: ['createdAt', 'updatedAt'],
          });
        }

        const settleTx = buildOrderSettlementLedgerTransaction({
          order: orderRecord,
          actorUid: caller.uid,
          occurredAtIso: nowIso,
        });
        settleTx.transactionId = stlDocId;
        writes.push({
          type: 'create',
          docPath: `ledgerTransactions/${stlDocId}`,
          data: settleTx as unknown as Record<string, unknown>,
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        await db.commitWrites(writes, caller.idToken);
        const saved = await db.getDoc(`ledgerTransactions/${stlDocId}`, caller.idToken);
        res.status(201).json({ idempotent: false, transaction: saved ?? settleTx });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/ledger/adjustments',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminLedgerAdjustmentSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid admin ledger adjustment request.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const nowMs = Date.now();
        const adjustmentId = `ADJ-${nowMs.toString(36).toUpperCase()}`;
        const tx = buildAdminAdjustmentLedgerTransaction({
          adjustmentId,
          resellerId: parsed.data.resellerId,
          adminUid: caller.uid,
          direction: parsed.data.direction,
          amountKobo: parsed.data.amountKobo,
          reason: parsed.data.reason,
          reversalOfTransactionId: parsed.data.reversalOfTransactionId,
          occurredAtIso: new Date(nowMs).toISOString(),
        });

        const logId = `log_${nowMs}_adj`;
        await db.commitWrites(
          [
            {
              type: 'create',
              docPath: `ledgerTransactions/${tx.transactionId}`,
              data: tx as unknown as Record<string, unknown>,
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: `admin_ledger_adjustment_${parsed.data.direction}`,
                resourceType: 'ledgerTransaction',
                resourceId: tx.transactionId,
                environment: 'sandbox',
                summary: `Admin posted balanced ${parsed.data.direction} adjustment of ${parsed.data.amountKobo} kobo for ${parsed.data.resellerId}.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        res.status(201).json({ transaction: tx });
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M7 — WITHDRAWALS & PAYOUT INFRASTRUCTURE (SANDBOX MODE ONLY)
  // =========================================================================

  router.get(
    '/withdrawals/overview',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();

        const [{ transactions }, bankRows, wdRows, pinDoc] = await Promise.all([
          syncResellerOrdersToLedger(caller.uid, caller.idToken, db),
          db.runQuery(
            {
              collectionId: 'bankAccounts',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 20,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'withdrawals',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 100,
            },
            caller.idToken,
          ),
          db.getDoc(`withdrawalSecurity/${caller.uid}`, caller.idToken).catch(() => null),
        ]);

        const wallet = computeWalletSummaryFromLedger(transactions);
        const bankAccounts = bankRows
          .map((r) => ({ accountId: r.id, ...r.data }) as BankAccountRecord)
          .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
        const withdrawals = wdRows
          .map((r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord)
          .sort((a, b) => Date.parse(b.requestedAt || '') - Date.parse(a.requestedAt || ''));

        res.status(200).json({
          sandboxMode: true,
          livePayoutExecuted: false,
          sandboxNotice: 'SANDBOX MODE — NO REAL BANK TRANSFER EXECUTED',
          policy: DEFAULT_WITHDRAWAL_POLICY,
          banks: SANDBOX_NIGERIAN_BANKS,
          wallet,
          hasWithdrawalPin: Boolean(pinDoc && typeof pinDoc.pinHash === 'string' && pinDoc.pinHash),
          pinLockedUntil:
            pinDoc && typeof pinDoc.lockedUntil === 'string' ? pinDoc.lockedUntil : null,
          bankAccounts,
          withdrawals,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/withdrawals/bank-accounts',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = upsertBankAccountSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid bank account details.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const bankInfo = SANDBOX_NIGERIAN_BANKS.find((b) => b.bankCode === parsed.data.bankCode);
        if (!bankInfo) {
          throw new ApiHttpError(
            400,
            'UNSUPPORTED_BANK_CODE',
            'Select a supported Nigerian bank from the sandbox payout directory.',
          );
        }

        if (!validateNigerianNuban(parsed.data.accountNumber)) {
          throw new ApiHttpError(400, 'INVALID_NUBAN', 'Bank account number must be 10 digits.');
        }

        const existingRows = await db.runQuery(
          {
            collectionId: 'bankAccounts',
            filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
            limit: 20,
          },
          caller.idToken,
        );

        const fingerprint = computeBankAccountFingerprint(
          caller.uid,
          bankInfo.bankCode,
          parsed.data.accountNumber,
        );
        const duplicate = existingRows.find(
          (r) => r.data.accountFingerprint === fingerprint,
        );
        if (duplicate) {
          throw new ApiHttpError(
            409,
            'DUPLICATE_BANK_ACCOUNT',
            'This bank account is already saved on your reseller profile.',
          );
        }

        const { maskedAccountNumber, last4 } = maskBankAccountNumber(parsed.data.accountNumber);
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const accountId = `ba_${nowMs.toString(36)}_${caller.uid.slice(0, 6)}`;
        const isDefault = parsed.data.setAsDefault || existingRows.length === 0;

        // Honest verification status: check live Paystack resolve only if non-sandbox key exists; never fake verification
        let verificationStatus: BankAccountRecord['verificationStatus'] = 'sandbox_unverified';
        let verificationNote =
          'Sandbox bank record saved with masked NUBAN (live Paystack NUBAN resolve unavailable in sandbox mode).';

        const paystackKey = process.env.PAYSTACK_SECRET_KEY ?? '';
        if (paystackKey && !paystackKey.includes('placeholder') && !paystackKey.startsWith('sk_test_sandbox')) {
          try {
            const resolveRes = await fetch(
              `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(parsed.data.accountNumber)}&bank_code=${encodeURIComponent(bankInfo.bankCode)}`,
              {
                headers: { Authorization: `Bearer ${paystackKey}` },
              },
            );
            if (resolveRes.ok) {
              const resolveJson = (await resolveRes.json()) as { status?: boolean; data?: { account_name?: string } };
              if (resolveJson.status && resolveJson.data?.account_name) {
                verificationStatus = 'paystack_test_resolved';
                verificationNote = `Resolved via Paystack API (${resolveJson.data.account_name}). Sandbox payout mode remains active.`;
              }
            }
          } catch {
            // Retain honest sandbox_unverified state on network/provider unavailability
          }
        }

        const record: BankAccountRecord = {
          accountId,
          resellerId: caller.uid,
          bankCode: bankInfo.bankCode,
          bankName: bankInfo.bankName,
          accountHolderName: parsed.data.accountHolderName,
          maskedAccountNumber,
          last4,
          accountFingerprint: fingerprint,
          verificationStatus,
          verificationNote,
          isDefault,
          environment: 'sandbox',
          updateHistory: [
            {
              action: 'added',
              actorUid: caller.uid,
              summary: `Added ${bankInfo.bankName} (${maskedAccountNumber})`,
              occurredAt: nowIso,
            },
          ],
        };

        const writes: FirestoreCommitWrite[] = [];
        if (isDefault) {
          for (const existing of existingRows) {
            if (existing.data.isDefault) {
              writes.push({
                type: 'update',
                docPath: `bankAccounts/${existing.id}`,
                data: { isDefault: false },
                updateFields: ['isDefault'],
                serverTimestamps: ['updatedAt'],
              });
            }
          }
        }

        writes.push({
          type: 'create',
          docPath: `bankAccounts/${accountId}`,
          data: record as unknown as Record<string, unknown>,
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        const logId = `log_${nowMs}_ba`;
        writes.push({
          type: 'create',
          docPath: `auditLogs/${logId}`,
          data: {
            logId,
            actorUid: caller.uid,
            action: 'payout_bank_account_added',
            resourceType: 'bankAccount',
            resourceId: accountId,
            environment: 'sandbox',
            summary: `Reseller added masked sandbox bank account ${bankInfo.bankName} (${maskedAccountNumber}).`,
          },
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        await db.commitWrites(writes, caller.idToken);
        res.status(201).json({ bankAccount: record });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/withdrawals/bank-accounts/:accountId/default',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const accountId = req.params.accountId;

        const target = await db.getDoc(`bankAccounts/${accountId}`, caller.idToken);
        if (!target) {
          throw new ApiHttpError(404, 'BANK_ACCOUNT_NOT_FOUND', 'Bank account record not found.');
        }
        if (target.resellerId !== caller.uid) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN_BANK_ACCOUNT',
            'You can only update your own payout bank accounts.',
          );
        }

        const existingRows = await db.runQuery(
          {
            collectionId: 'bankAccounts',
            filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
            limit: 20,
          },
          caller.idToken,
        );

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const prevHistory = Array.isArray(target.updateHistory) ? target.updateHistory : [];
        const updatedHistory = [
          ...prevHistory.slice(-19),
          {
            action: 'set_default',
            actorUid: caller.uid,
            summary: `Marked ${String(target.maskedAccountNumber)} as default payout destination`,
            occurredAt: nowIso,
          },
        ];

        const writes: FirestoreCommitWrite[] = existingRows
          .filter((r) => r.id !== accountId && Boolean(r.data.isDefault))
          .map((r) => ({
            type: 'update',
            docPath: `bankAccounts/${r.id}`,
            data: { isDefault: false },
            updateFields: ['isDefault'],
            serverTimestamps: ['updatedAt'],
          }));

        writes.push({
          type: 'update',
          docPath: `bankAccounts/${accountId}`,
          data: { isDefault: true, updateHistory: updatedHistory },
          updateFields: ['isDefault', 'updateHistory'],
          serverTimestamps: ['updatedAt'],
        });

        const logId = `log_${nowMs}_badf`;
        writes.push({
          type: 'create',
          docPath: `auditLogs/${logId}`,
          data: {
            logId,
            actorUid: caller.uid,
            action: 'payout_bank_account_default_changed',
            resourceType: 'bankAccount',
            resourceId: accountId,
            environment: 'sandbox',
            summary: `Reseller updated default sandbox payout account to ${String(target.maskedAccountNumber)}.`,
          },
          serverTimestamps: ['createdAt', 'updatedAt'],
        });

        await db.commitWrites(writes, caller.idToken);
        const saved = await db.getDoc(`bankAccounts/${accountId}`, caller.idToken);
        res.status(200).json({ bankAccount: saved });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/withdrawals/security/pin',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = setWithdrawalPinSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid withdrawal PIN format.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        if (!validateWithdrawalPinFormat(parsed.data.pin)) {
          throw new ApiHttpError(400, 'INVALID_PIN_FORMAT', 'Withdrawal PIN must be 4 to 6 digits.');
        }

        const existing = await db.getDoc(`withdrawalSecurity/${caller.uid}`, caller.idToken).catch(() => null);
        if (existing && typeof existing.pinHash === 'string' && existing.pinHash) {
          if (!parsed.data.currentPin || !verifyWithdrawalPinHash(parsed.data.currentPin, existing.pinHash)) {
            throw new ApiHttpError(
              403,
              'INVALID_CURRENT_PIN',
              'Enter your current withdrawal PIN before changing it.',
            );
          }
        }

        const nowMs = Date.now();
        const pinHash = hashWithdrawalPin(parsed.data.pin);
        const securityData = {
          uid: caller.uid,
          pinHash,
          failedAttempts: 0,
          lockedUntil: '',
          pinUpdatedAt: new Date(nowMs).toISOString(),
          environment: 'sandbox',
        };

        const logId = `log_${nowMs}_pin`;
        await db.commitWrites(
          [
            {
              type: existing ? 'update' : 'create',
              docPath: `withdrawalSecurity/${caller.uid}`,
              data: securityData,
              ...(existing ? { updateFields: Object.keys(securityData) } : {}),
              serverTimestamps: existing ? ['updatedAt'] : ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: existing ? 'withdrawal_pin_rotated' : 'withdrawal_pin_configured',
                resourceType: 'withdrawalSecurity',
                resourceId: caller.uid,
                environment: 'sandbox',
                summary: `Reseller ${existing ? 'updated' : 'configured'} server-hashed withdrawal PIN.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        res.status(200).json({ configured: true, pinUpdatedAt: securityData.pinUpdatedAt });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/withdrawals/request',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = requestWithdrawalSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid withdrawal request payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const outcome = await runWithKeyLock(withdrawalUserLocks, caller.uid, async () => {
          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();

          // 1. Check idempotency key first
          const explicitIdemp = parsed.data.idempotencyKey?.trim() || '';
          const idempotencyKey =
            explicitIdemp ||
            `wd_${caller.uid.slice(0, 8)}_${nowMs.toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
          const existingWdRows = await db.runQuery(
            {
              collectionId: 'withdrawals',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 100,
            },
            caller.idToken,
          );
          const existingWithdrawals = existingWdRows.map(
            (r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord,
          );
          const idempotentMatch = existingWithdrawals.find(
            (w) => w.idempotencyKey === idempotencyKey,
          );
          if (idempotentMatch) {
            return {
              status: 200 as const,
              body: { idempotent: true, withdrawal: idempotentMatch },
            };
          }

          // 2. Verify withdrawal PIN with brute-force lockout protection & read updateTime for optimistic concurrency
          const pinMeta = await readDocWithMeta(
            db,
            `withdrawalSecurity/${caller.uid}`,
            caller.idToken,
          ).catch(() => null);
          const pinDoc = pinMeta?.data ?? null;
          const hasPinConfigured = Boolean(pinDoc && typeof pinDoc.pinHash === 'string' && pinDoc.pinHash);
          if (!hasPinConfigured) {
            throw new ApiHttpError(
              403,
              'WITHDRAWAL_PIN_REQUIRED',
              'Configure your withdrawal security PIN before requesting a payout.',
            );
          }

          const lockedUntilIso = typeof pinDoc?.lockedUntil === 'string' ? pinDoc.lockedUntil : '';
          if (lockedUntilIso && Date.parse(lockedUntilIso) > nowMs) {
            throw new ApiHttpError(
              429,
              'WITHDRAWAL_PIN_LOCKED',
              'Too many incorrect withdrawal PIN attempts. Try again later.',
            );
          }

          if (!verifyWithdrawalPinHash(parsed.data.pin, String(pinDoc!.pinHash))) {
            const nextFails = Number(pinDoc?.failedAttempts ?? 0) + 1;
            const shouldLock = nextFails >= 5;
            const lockUntil = shouldLock ? new Date(nowMs + 15 * 60 * 1000).toISOString() : '';
            await db.commitWrites(
              [
                {
                  type: 'update',
                  docPath: `withdrawalSecurity/${caller.uid}`,
                  data: { failedAttempts: nextFails, lockedUntil: lockUntil },
                  updateFields: ['failedAttempts', 'lockedUntil'],
                  serverTimestamps: ['updatedAt'],
                  expectedUpdateTime: pinMeta?.updateTime,
                },
              ],
              caller.idToken,
            );
            throw new ApiHttpError(
              403,
              'INVALID_WITHDRAWAL_PIN',
              shouldLock
                ? 'Withdrawal PIN locked for 15 minutes after 5 failed attempts.'
                : 'Incorrect withdrawal PIN.',
            );
          }

          // 3. Load bank account owned by caller
          const bankRows = await db.runQuery(
            {
              collectionId: 'bankAccounts',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 20,
            },
            caller.idToken,
          );
          const bankAccounts = bankRows.map(
            (r) => ({ accountId: r.id, ...r.data }) as BankAccountRecord,
          );
          const selectedBank = parsed.data.bankAccountId
            ? bankAccounts.find((b) => b.accountId === parsed.data.bankAccountId)
            : bankAccounts.find((b) => b.isDefault) ?? bankAccounts[0];
          if (!selectedBank) {
            throw new ApiHttpError(
              400,
              'BANK_ACCOUNT_REQUIRED',
              'Add a sandbox payout bank account before submitting a withdrawal request.',
            );
          }

          // 4. Compute authoritative ledger availableBalanceKobo server-side
          const { transactions } = await syncResellerOrdersToLedger(
            caller.uid,
            caller.idToken,
            db,
          );
          const wallet = computeWalletSummaryFromLedger(transactions);
          const todayDatePrefix = nowIso.slice(0, 10);
          const todayRequestedKobo = existingWithdrawals
            .filter(
              (w) =>
                w.requestedAt?.startsWith(todayDatePrefix) &&
                w.status !== 'rejected' &&
                w.status !== 'failed' &&
                w.status !== 'cancelled',
            )
            .reduce((sum, w) => sum + Math.trunc(w.grossAmountKobo), 0);
          const activeRequestCount = existingWithdrawals.filter((w) =>
            isActiveWithdrawalStatus(w.status),
          ).length;

          const eligibility = evaluateWithdrawalEligibility({
            grossAmountKobo: parsed.data.amountKobo,
            availableBalanceKobo: wallet.availableBalanceKobo,
            todayRequestedKobo,
            activeRequestCount,
            emailVerified: caller.emailVerified,
            hasPinConfigured: true,
            hasDefaultBankAccount: true,
            policy: DEFAULT_WITHDRAWAL_POLICY,
          });

          if (!eligibility.eligible) {
            throw new ApiHttpError(
              eligibility.code === 'ACTIVE_WITHDRAWAL_EXISTS' ? 409 : 400,
              eligibility.code || 'WITHDRAWAL_NOT_ELIGIBLE',
              eligibility.reason || 'Withdrawal request does not meet sandbox eligibility rules.',
            );
          }

          const withdrawalId = explicitIdemp
            ? `HH-WD-IDEMP-${crypto
                .createHash('sha256')
                .update(`${caller.uid}:${explicitIdemp}`)
                .digest('hex')
                .slice(0, 16)
                .toUpperCase()}`
            : generateWithdrawalId(caller.uid, nowMs);
          const breakdown = computeWithdrawalBreakdownKobo(
            parsed.data.amountKobo,
            DEFAULT_WITHDRAWAL_POLICY,
          );
          const reserveTx = buildWithdrawalReserveLedgerTransaction({
            withdrawalId,
            resellerId: caller.uid,
            actorUid: caller.uid,
            amountKobo: breakdown.grossAmountKobo,
            occurredAtIso: nowIso,
          });
          reserveTx.transactionId = `lgr_wdr_${withdrawalId}`;

          const withdrawalRecord: WithdrawalRecord = {
            withdrawalId,
            resellerId: caller.uid,
            bankAccountId: selectedBank.accountId,
            bankName: selectedBank.bankName,
            bankCode: selectedBank.bankCode,
            accountHolderName: selectedBank.accountHolderName,
            maskedAccountNumber: selectedBank.maskedAccountNumber,
            grossAmountKobo: breakdown.grossAmountKobo,
            feeKobo: breakdown.feeKobo,
            netPayoutKobo: breakdown.netPayoutKobo,
            currency: 'NGN',
            status: 'pending_review',
            idempotencyKey,
            reservationTransactionId: reserveTx.transactionId,
            releaseTransactionId: '',
            completionTransactionId: '',
            requestedAt: nowIso,
            reviewedByAdminUid: '',
            rejectionReason: '',
            adminNote: 'Queued for sandbox admin approval (no live bank transfer executed).',
            livePayoutExecuted: false,
            environment: 'sandbox',
          };

          const logId = `log_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
          try {
            await db.commitWrites(
              [
                {
                  type: 'create',
                  docPath: `withdrawals/${withdrawalId}`,
                  data: withdrawalRecord as unknown as Record<string, unknown>,
                  serverTimestamps: ['createdAt', 'updatedAt'],
                },
                {
                  type: 'create',
                  docPath: `ledgerTransactions/${reserveTx.transactionId}`,
                  data: reserveTx as unknown as Record<string, unknown>,
                  serverTimestamps: ['createdAt', 'updatedAt'],
                },
                {
                  // Optimistic concurrency lock + atomic PIN failedAttempts reset across distributed instances
                  type: 'update',
                  docPath: `withdrawalSecurity/${caller.uid}`,
                  data: { failedAttempts: 0, lockedUntil: '' },
                  updateFields: ['failedAttempts', 'lockedUntil'],
                  serverTimestamps: ['updatedAt'],
                  expectedUpdateTime: pinMeta?.updateTime,
                },
                {
                  type: 'create',
                  docPath: `auditLogs/${logId}`,
                  data: {
                    logId,
                    actorUid: caller.uid,
                    action: 'withdrawal_requested_sandbox',
                    resourceType: 'withdrawal',
                    resourceId: withdrawalId,
                    environment: 'sandbox',
                    summary: `Reseller requested sandbox withdrawal ${withdrawalId} (${breakdown.grossAmountKobo} kobo gross, ${breakdown.netPayoutKobo} kobo net) to ${selectedBank.maskedAccountNumber}.`,
                  },
                  serverTimestamps: ['createdAt', 'updatedAt'],
                },
              ],
              caller.idToken,
            );
          } catch (commitErr) {
            if (commitErr instanceof ApiHttpError && commitErr.code === 'FIRESTORE_CONFLICT') {
              if (explicitIdemp) {
                const retryRows = await db.runQuery(
                  {
                    collectionId: 'withdrawals',
                    filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
                    limit: 100,
                  },
                  caller.idToken,
                );
                const retryMatch = retryRows
                  .map((r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord)
                  .find((w) => w.idempotencyKey === idempotencyKey);
                if (retryMatch) {
                  return {
                    status: 200 as const,
                    body: { idempotent: true, withdrawal: retryMatch },
                  };
                }
              }
              throw new ApiHttpError(
                409,
                'CONCURRENT_WITHDRAWAL_CONFLICT',
                'A concurrent withdrawal update was detected. Refresh your balance and retry.',
              );
            }
            throw commitErr;
          }

          return {
            status: 201 as const,
            body: {
              idempotent: false,
              sandboxNotice: 'SANDBOX MODE — NO REAL BANK TRANSFER EXECUTED',
              withdrawal: withdrawalRecord,
              reservationTransaction: reserveTx,
            },
          };
        });

        res.status(outcome.status).json(outcome.body);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/withdrawals/:withdrawalId/cancel',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const withdrawalId = req.params.withdrawalId;
        const updated = await runWithKeyLock(withdrawalDocLocks, withdrawalId, async () => {
          const wdMeta = await readDocWithMeta(db, `withdrawals/${withdrawalId}`, caller.idToken);
          if (!wdMeta) {
            throw new ApiHttpError(404, 'WITHDRAWAL_NOT_FOUND', 'Withdrawal record not found.');
          }
          const wd = wdMeta.data;

          const isAdminCaller = await checkCallerIsAdmin(caller, db);
          if (wd.resellerId !== caller.uid && !isAdminCaller) {
            throw new ApiHttpError(
              403,
              'FORBIDDEN_WITHDRAWAL_ACCESS',
              'You can only cancel your own withdrawal requests.',
            );
          }

          const currentStatus = String(wd.status ?? '') as WithdrawalStatus;
          if (!canTransitionWithdrawalStatus(currentStatus, 'cancelled')) {
            throw new ApiHttpError(
              409,
              'INVALID_WITHDRAWAL_TRANSITION',
              `Cannot cancel withdrawal in "${currentStatus}" status.`,
            );
          }

          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          const relTxId = `lgr_wrl_${withdrawalId}`;
          const existingRel = await db
            .getDoc(`ledgerTransactions/${relTxId}`, caller.idToken)
            .catch(() => null);

          const releaseTx = buildWithdrawalReleaseLedgerTransaction({
            withdrawalId,
            resellerId: String(wd.resellerId),
            actorUid: caller.uid,
            amountKobo: Number(wd.grossAmountKobo ?? 0),
            reversalOfTransactionId: String(wd.reservationTransactionId || `lgr_wdr_${withdrawalId}`),
            reason: 'cancelled by reseller',
            occurredAtIso: nowIso,
          });
          releaseTx.transactionId = relTxId;

          const updateData = {
            status: 'cancelled',
            releaseTransactionId: relTxId,
            adminNote: 'Cancelled by reseller prior to payout review.',
          };
          const logId = `log_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
          const writes: FirestoreCommitWrite[] = [
            {
              type: 'update',
              docPath: `withdrawals/${withdrawalId}`,
              data: updateData,
              updateFields: Object.keys(updateData),
              serverTimestamps: ['updatedAt'],
              expectedUpdateTime: wdMeta.updateTime,
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: 'withdrawal_cancelled_sandbox',
                resourceType: 'withdrawal',
                resourceId: withdrawalId,
                environment: 'sandbox',
                summary: `Sandbox withdrawal ${withdrawalId} cancelled and reserved balance released.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ];

          if (!existingRel) {
            writes.push({
              type: 'create',
              docPath: `ledgerTransactions/${relTxId}`,
              data: releaseTx as unknown as Record<string, unknown>,
              serverTimestamps: ['createdAt', 'updatedAt'],
            });
          }

          await db.commitWrites(writes, caller.idToken);
          return db.getDoc(`withdrawals/${withdrawalId}`, caller.idToken);
        });

        res.status(200).json({ withdrawal: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/withdrawals',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const rows = await db.runQuery(
          {
            collectionId: 'withdrawals',
            limit: 100,
          },
          caller.idToken,
        );
        const withdrawals = rows
          .map((r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord)
          .sort((a, b) => Date.parse(b.requestedAt || '') - Date.parse(a.requestedAt || ''));

        res.status(200).json({
          sandboxMode: true,
          livePayoutExecuted: false,
          withdrawals,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/withdrawals/:withdrawalId/review',
    withdrawalSecurityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminWithdrawalReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid withdrawal review payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const withdrawalId = req.params.withdrawalId;
        const updated = await runWithKeyLock(withdrawalDocLocks, withdrawalId, async () => {
          const wdMeta = await readDocWithMeta(db, `withdrawals/${withdrawalId}`, caller.idToken);
          if (!wdMeta) {
            throw new ApiHttpError(404, 'WITHDRAWAL_NOT_FOUND', 'Withdrawal record not found.');
          }
          const wd = wdMeta.data;

          const currentStatus = String(wd.status ?? '') as WithdrawalStatus;
          const targetStatus = parsed.data.decision as WithdrawalStatus;
          if (!canTransitionWithdrawalStatus(currentStatus, targetStatus)) {
            throw new ApiHttpError(
              409,
              'INVALID_WITHDRAWAL_TRANSITION',
              `Invalid withdrawal transition from "${currentStatus}" to "${targetStatus}".`,
            );
          }

          if ((targetStatus === 'rejected' || targetStatus === 'failed') && parsed.data.rejectionReason.trim().length < 5) {
            throw new ApiHttpError(
              400,
              'REJECTION_REASON_REQUIRED',
              'Provide at least 5 characters explaining why the withdrawal was rejected or marked failed.',
            );
          }

          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          const resellerId = String(wd.resellerId);
          const grossAmountKobo = Math.trunc(Number(wd.grossAmountKobo ?? 0));
          const writes: FirestoreCommitWrite[] = [];

          const updateData: Record<string, unknown> = {
            status: targetStatus,
            reviewedByAdminUid: caller.uid,
            rejectionReason: parsed.data.rejectionReason,
            adminNote:
              parsed.data.adminNote ||
              `Admin moved sandbox withdrawal to ${targetStatus} (no live bank transfer executed).`,
            livePayoutExecuted: false,
          };

          if (targetStatus === 'rejected' || targetStatus === 'failed') {
            const relTxId = `lgr_wrl_${withdrawalId}`;
            const existingRel = await db
              .getDoc(`ledgerTransactions/${relTxId}`, caller.idToken)
              .catch(() => null);
            updateData.releaseTransactionId = relTxId;
            if (!existingRel) {
              const relTx = buildWithdrawalReleaseLedgerTransaction({
                withdrawalId,
                resellerId,
                actorUid: caller.uid,
                amountKobo: grossAmountKobo,
                reversalOfTransactionId: String(wd.reservationTransactionId || `lgr_wdr_${withdrawalId}`),
                reason: targetStatus === 'rejected' ? 'rejected by admin' : 'sandbox payout failed',
                occurredAtIso: nowIso,
              });
              relTx.transactionId = relTxId;
              writes.push({
                type: 'create',
                docPath: `ledgerTransactions/${relTxId}`,
                data: relTx as unknown as Record<string, unknown>,
                serverTimestamps: ['createdAt', 'updatedAt'],
              });
            }
          } else if (targetStatus === 'completed') {
            const compTxId = `lgr_wdc_${withdrawalId}`;
            const existingComp = await db
              .getDoc(`ledgerTransactions/${compTxId}`, caller.idToken)
              .catch(() => null);
            updateData.completionTransactionId = compTxId;
            if (!existingComp) {
              const compTx = buildWithdrawalCompleteLedgerTransaction({
                withdrawalId,
                resellerId,
                actorUid: caller.uid,
                amountKobo: grossAmountKobo,
                occurredAtIso: nowIso,
              });
              compTx.transactionId = compTxId;
              writes.push({
                type: 'create',
                docPath: `ledgerTransactions/${compTxId}`,
                data: compTx as unknown as Record<string, unknown>,
                serverTimestamps: ['createdAt', 'updatedAt'],
              });
            }
          }

          const logId = `log_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
          writes.unshift({
            type: 'update',
            docPath: `withdrawals/${withdrawalId}`,
            data: updateData,
            updateFields: Object.keys(updateData),
            serverTimestamps: ['updatedAt'],
            expectedUpdateTime: wdMeta.updateTime,
          });
          writes.push({
            type: 'create',
            docPath: `auditLogs/${logId}`,
            data: {
              logId,
              actorUid: caller.uid,
              action: `admin_withdrawal_${targetStatus}`,
              resourceType: 'withdrawal',
              resourceId: withdrawalId,
              environment: 'sandbox',
              summary: `Admin set sandbox withdrawal ${withdrawalId} to ${targetStatus} (livePayoutExecuted=false).`,
            },
            serverTimestamps: ['createdAt', 'updatedAt'],
          });

          await db.commitWrites(writes, caller.idToken);
          return db.getDoc(`withdrawals/${withdrawalId}`, caller.idToken);
        });

        res.status(200).json({
          sandboxMode: true,
          livePayoutExecuted: false,
          withdrawal: updated,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M8 — CUSTOMERS, MARKETING, TRACKING LINKS, QR CODES, NOTICE & REFERRALS
  // =========================================================================

  router.get(
    '/customers',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [orderRows, overrideRows] = await Promise.all([
          db.runQuery(
            {
              collectionId: 'orders',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 200,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'customerRecords',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 200,
            },
            caller.idToken,
          ),
        ]);

        const orders = orderRows.map((r) => ({ orderId: r.id, ...r.data }) as OrderRecord);
        const overrides = overrideRows.map(
          (r) => ({ customerKey: r.id, ...r.data }) as CustomerOverrideRecord,
        );
        const customers = deriveStoreCustomersFromOrders(caller.uid, orders, overrides);

        const searchQ =
          typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
        const filtered = searchQ
          ? customers.filter(
              (c) =>
                c.customerName.toLowerCase().includes(searchQ) ||
                c.customerEmail.toLowerCase().includes(searchQ) ||
                c.customerKey.toLowerCase().includes(searchQ),
            )
          : customers;

        res.status(200).json({
          privacyNotice:
            'Customer records are strictly scoped to your store. Only authorized corrections or privacy anonymization are permitted.',
          customers: filtered,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/customers/:customerKey',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = updateCustomerSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid customer update payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const customerKey = req.params.customerKey;

        // Verify ownership: customerKey must derive from at least one order belonging to caller.uid
        const orderRows = await db.runQuery(
          {
            collectionId: 'orders',
            filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
            limit: 200,
          },
          caller.idToken,
        );
        const belongsToCaller = orderRows.some(
          (r) => buildCustomerKey(caller.uid, String(r.data.customerUid || '')) === customerKey,
        );
        if (!belongsToCaller) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN_CUSTOMER_RECORD',
            'You can only update customer records belonging to your own store.',
          );
        }

        const existing = await db.getDoc(`customerRecords/${customerKey}`, caller.idToken).catch(() => null);
        const nowMs = Date.now();
        const overrideData: Record<string, unknown> = {
          customerKey,
          resellerId: caller.uid,
          ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          ...(parsed.data.anonymize ? { status: 'anonymized' } : { status: 'active' }),
        };

        const logId = `log_${nowMs}_cust`;
        await db.commitWrites(
          [
            {
              type: existing ? 'update' : 'create',
              docPath: `customerRecords/${customerKey}`,
              data: overrideData,
              ...(existing ? { updateFields: Object.keys(overrideData) } : {}),
              serverTimestamps: existing ? ['updatedAt'] : ['createdAt', 'updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: parsed.data.anonymize ? 'customer_anonymized' : 'customer_record_updated',
                resourceType: 'customerRecord',
                resourceId: customerKey,
                environment: 'sandbox',
                summary: parsed.data.anonymize
                  ? `Reseller anonymized customer profile ${customerKey} per privacy request.`
                  : `Reseller updated customer record ${customerKey}.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        res.status(200).json({ customerOverride: overrideData });
      } catch (err) {
        next(err);
      }
    },
  );

  const assertNoForeignTenantOverride = (req: express.Request, callerUid: string) => {
    const queryResellerId =
      typeof req.query.resellerId === 'string' ? req.query.resellerId.trim() : '';
    const queryStoreId = typeof req.query.storeId === 'string' ? req.query.storeId.trim() : '';
    const bodyObj =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    const bodyResellerId =
      bodyObj && typeof bodyObj.resellerId === 'string' ? bodyObj.resellerId.trim() : '';
    const bodyStoreId =
      bodyObj && typeof bodyObj.storeId === 'string' ? bodyObj.storeId.trim() : '';

    for (const candidate of [queryResellerId, queryStoreId, bodyResellerId, bodyStoreId]) {
      if (candidate && candidate !== callerUid) {
        throw new ApiHttpError(
          403,
          'FORBIDDEN_ANALYTICS_TENANT_ACCESS',
          'Analytics and marketing queries are strictly scoped to your authenticated reseller account.',
        );
      }
    }
  };

  const validateCustomDateRangeParams = (input: {
    preset: string;
    startDate?: string;
    endDate?: string;
  }) => {
    if (input.preset !== 'custom') return;
    if (!input.startDate || !input.endDate) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        'Custom date range requires both startDate and endDate in YYYY-MM-DD format.',
      );
    }
    const s = Date.parse(`${input.startDate}T00:00:00.000Z`);
    const e = Date.parse(`${input.endDate}T23:59:59.999Z`);
    if (!Number.isFinite(s) || !Number.isFinite(e) || s > e) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        'Custom date range startDate must be valid and on or before endDate.',
      );
    }
  };

  router.get(
    '/marketing/overview',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        assertNoForeignTenantOverride(req, caller.uid);
        const parsed = marketingOverviewQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid marketing date-range filter.',
          );
        }
        validateCustomDateRangeParams(parsed.data);
        const dateRange = resolveAnalyticsDateRange(parsed.data);
        const isBoundedRange = dateRange.startMs !== null && dateRange.endMs !== null;

        const db = getFirestore();
        const [storeDoc, rawSub, linkRows, visitRows, orderRows, noticeDoc, refRows] = await Promise.all([
          db.getDoc(`stores/${caller.uid}`, caller.idToken).catch(() => null),
          db.getDoc(`subscriptions/${caller.uid}`, caller.idToken).catch(() => null),
          db.runQuery(
            {
              collectionId: 'trackingLinks',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 200,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'trackingVisits',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 1000,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'orders',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 500,
            },
            caller.idToken,
          ),
          db.getDoc(`storeNotices/${caller.uid}`, caller.idToken).catch(() => null),
          db.runQuery(
            {
              collectionId: 'referrals',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 500,
            },
            caller.idToken,
          ),
        ]);

        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const isPublicStoreActive = entitlements.effectiveStatus === 'active';
        const storeSlug = String(storeDoc?.storeSlug || '').trim() || 'sandbox-store';

        const orders = orderRows.map((r) => ({ orderId: r.id, ...r.data }) as OrderRecord);
        const filteredOrders = orders.filter((o) => {
          if (!isBoundedRange) return true;
          const ts = Date.parse(o.createdAt || o.updatedAt || '');
          return (
            Number.isFinite(ts) &&
            ts >= (dateRange.startMs as number) &&
            ts <= (dateRange.endMs as number)
          );
        });
        const paidValidOrders = filteredOrders.filter((o) => isPaidActiveOrder(o));
        const customers = deriveStoreCustomersFromOrders(caller.uid, filteredOrders);

        const visits = visitRows
          .map((r) => ({ visitId: r.id, ...r.data }) as TrackingVisitRecord)
          .filter((v) => v.resellerId === caller.uid && isVisitWithinUtcDateRange(v, dateRange));

        const links: TrackingLinkRecord[] = linkRows.map((r) => {
          const link = { linkId: r.id, ...r.data } as TrackingLinkRecord;
          const filteredUniqueCount = visits.filter((v) => v.linkId === link.linkId).length;
          const uniqueVisitCount = isBoundedRange
            ? filteredUniqueCount
            : Math.max(filteredUniqueCount, Math.max(0, Math.trunc(link.uniqueVisits || 0)));
          const totalVisitCount = isBoundedRange
            ? filteredUniqueCount
            : Math.max(uniqueVisitCount, Math.max(0, Math.trunc(link.totalVisits || 0)));
          const attributedOrdersList = paidValidOrders.filter(
            (o) => (o as unknown as Record<string, unknown>).trackingLinkId === link.linkId,
          );
          const attributedRevenueKobo = attributedOrdersList.reduce(
            (sum, o) => sum + Math.trunc(o.totalAmountKobo),
            0,
          );
          return {
            ...link,
            totalVisits: totalVisitCount,
            uniqueVisits: uniqueVisitCount,
            attributedOrders: attributedOrdersList.length,
            attributedRevenueKobo,
          };
        });

        const totalVisits = links.reduce((sum, l) => sum + l.totalVisits, 0);
        const uniqueVisits = links.reduce((sum, l) => sum + l.uniqueVisits, 0);
        const qrVisits = links
          .filter((l) => l.channel === 'qr_print')
          .reduce((sum, l) => sum + l.uniqueVisits, 0);
        const attributedOrdersCount = links.reduce((sum, l) => sum + l.attributedOrders, 0);
        const conversionRatePercent =
          uniqueVisits > 0
            ? Number(((attributedOrdersCount / uniqueVisits) * 100).toFixed(1))
            : 0;

        const referrals = refRows
          .map((r) => ({ referralId: r.id, ...r.data }) as ReferralRecord)
          .filter((r) => {
            if (!isBoundedRange || !r.createdAt) return true;
            const ts = Date.parse(r.createdAt);
            return (
              Number.isFinite(ts) &&
              ts >= (dateRange.startMs as number) &&
              ts <= (dateRange.endMs as number)
            );
          });
        const qualifiedReferrals = referrals.filter((r) => r.status === 'qualified');

        res.status(200).json({
          storeSlug,
          isPublicStoreActive,
          dateRange,
          summary: {
            totalVisits,
            uniqueVisits,
            qrVisits,
            totalCustomers: customers.length,
            attributedOrders: attributedOrdersCount,
            conversionRatePercent,
            qualifiedReferralsCount: qualifiedReferrals.length,
            referralRewardsKobo: qualifiedReferrals.reduce(
              (sum, r) => sum + Math.trunc(r.rewardAmountKobo),
              0,
            ),
          },
          links,
          notice: noticeDoc,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/marketing/links',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = createTrackingLinkSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid tracking link payload.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [storeDoc, rawSub] = await Promise.all([
          db.getDoc(`stores/${caller.uid}`, caller.idToken).catch(() => null),
          db.getDoc(`subscriptions/${caller.uid}`, caller.idToken).catch(() => null),
        ]);

        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        if (entitlements.effectiveStatus !== 'active') {
          throw new ApiHttpError(
            403,
            'STORE_PRIVATE_DRAFT',
            'Activate a sandbox Starter or Pro subscription before publishing public tracking links or QR storefronts.',
          );
        }

        const storeSlug = String(storeDoc?.storeSlug || '').trim() || `store-${caller.uid.slice(0, 6)}`;
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const linkId = `lnk_${nowMs.toString(36)}_${caller.uid.slice(0, 5)}`;
        const token = generateSecureTrackingToken();

        const record: TrackingLinkRecord & { storePublishedStatus: string } = {
          linkId,
          resellerId: caller.uid,
          storeSlug,
          label: parsed.data.label,
          campaign: parsed.data.campaign,
          channel: parsed.data.channel,
          token,
          destinationPath: buildTrackingDestinationPath(storeSlug, token),
          active: true,
          totalVisits: 0,
          uniqueVisits: 0,
          attributedOrders: 0,
          attributedRevenueKobo: 0,
          storePublishedStatus: 'active',
          createdAt: nowIso,
        };

        await db.createDoc(`trackingLinks/${linkId}`, record as unknown as Record<string, unknown>, caller.idToken);
        res.status(201).json({ link: record });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/marketing/links/:linkId',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = toggleTrackingLinkSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid active status.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const linkId = req.params.linkId;
        const link = await db.getDoc(`trackingLinks/${linkId}`, caller.idToken);
        if (!link) {
          throw new ApiHttpError(404, 'LINK_NOT_FOUND', 'Tracking link not found.');
        }
        if (link.resellerId !== caller.uid) {
          throw new ApiHttpError(403, 'FORBIDDEN_LINK_ACCESS', 'Cannot edit another store’s tracking link.');
        }

        await db.updateDocFields(
          `trackingLinks/${linkId}`,
          { active: parsed.data.active },
          caller.idToken,
        );
        const updated = await db.getDoc(`trackingLinks/${linkId}`, caller.idToken);
        res.status(200).json({ link: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/marketing/notice',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const notice = await db.getDoc(`storeNotices/${caller.uid}`, caller.idToken).catch(() => null);
        res.status(200).json({ notice });
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/marketing/notice',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = upsertStoreNoticeSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid store notice payload.',
          );
        }

        const safetyCheck = validateStoreNoticeContent({
          title: parsed.data.title,
          message: parsed.data.message,
          expiresAt: parsed.data.expiresAt,
        });
        if (!safetyCheck.valid) {
          throw new ApiHttpError(400, 'UNSAFE_NOTICE_CONTENT', safetyCheck.reason || 'Unsafe notice content.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [storeDoc, rawSub, existing] = await Promise.all([
          db.getDoc(`stores/${caller.uid}`, caller.idToken).catch(() => null),
          db.getDoc(`subscriptions/${caller.uid}`, caller.idToken).catch(() => null),
          db.getDoc(`storeNotices/${caller.uid}`, caller.idToken).catch(() => null),
        ]);

        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const isPublicStoreActive = entitlements.effectiveStatus === 'active';
        const storeSlug = String(storeDoc?.storeSlug || '').trim() || `store-${caller.uid.slice(0, 6)}`;

        const nowIso = new Date().toISOString();
        const noticeData: StoreNoticeRecord & { isPublicStoreActive: boolean } = {
          resellerId: caller.uid,
          storeSlug,
          title: parsed.data.title,
          message: parsed.data.message,
          tone: parsed.data.tone,
          enabled: parsed.data.enabled,
          expiresAt: parsed.data.expiresAt,
          isPublicStoreActive,
          updatedAt: nowIso,
        };

        await db.commitWrites(
          [
            {
              type: existing ? 'update' : 'create',
              docPath: `storeNotices/${caller.uid}`,
              data: noticeData as unknown as Record<string, unknown>,
              ...(existing ? { updateFields: Object.keys(noticeData) } : {}),
              serverTimestamps: existing ? ['updatedAt'] : ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        res.status(200).json({ notice: noticeData });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/referrals/overview',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const [cfgDoc, refRows, codeRows] = await Promise.all([
          db.getDoc(`referralConfigs/${caller.uid}`, caller.idToken).catch(() => null),
          db.runQuery(
            {
              collectionId: 'referrals',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 100,
            },
            caller.idToken,
          ),
          db.runQuery(
            {
              collectionId: 'referralCodes',
              filters: [{ field: 'resellerId', op: 'EQUAL', value: caller.uid }],
              limit: 50,
            },
            caller.idToken,
          ),
        ]);

        const config: ReferralConfigRecord = cfgDoc
          ? ({ resellerId: caller.uid, ...cfgDoc } as ReferralConfigRecord)
          : {
              resellerId: caller.uid,
              ...DEFAULT_REFERRAL_CONFIG,
              updatedAt: new Date().toISOString(),
            };
        const referrals = refRows
          .map((r) => ({ referralId: r.id, ...r.data }) as ReferralRecord)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const codes = codeRows.map((r) => ({ code: r.id, ...r.data }));

        res.status(200).json({
          config,
          referrals,
          codes,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/referrals/config',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = updateReferralConfigSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid referral configuration.',
          );
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const existing = await db.getDoc(`referralConfigs/${caller.uid}`, caller.idToken).catch(() => null);
        const nowIso = new Date().toISOString();
        const cfg: ReferralConfigRecord = {
          resellerId: caller.uid,
          enabled: parsed.data.enabled,
          rewardType: parsed.data.rewardType,
          rewardValue: parsed.data.rewardValue,
          maxRewardPerOrderKobo: parsed.data.maxRewardPerOrderKobo,
          minimumOrderAmountKobo: parsed.data.minimumOrderAmountKobo,
          referralCodePrefix: parsed.data.referralCodePrefix.toUpperCase(),
          updatedAt: nowIso,
        };

        await db.commitWrites(
          [
            {
              type: existing ? 'update' : 'create',
              docPath: `referralConfigs/${caller.uid}`,
              data: cfg as unknown as Record<string, unknown>,
              ...(existing ? { updateFields: Object.keys(cfg) } : {}),
              serverTimestamps: existing ? ['updatedAt'] : ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        res.status(200).json({ config: cfg });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/referrals/codes',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = createReferralCodeSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid referral code request.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        const targetResellerId = parsed.data.storeId || caller.uid;
        const cfgDoc = await db
          .getDoc(`referralConfigs/${targetResellerId}`, caller.idToken)
          .catch(() => null);

        if (!cfgDoc || !cfgDoc.enabled) {
          throw new ApiHttpError(
            403,
            'REFERRAL_DISABLED',
            'Store owner must enable the referral programme before issuing referral codes.',
          );
        }

        const code = generateReferralCode(String(cfgDoc.referralCodePrefix || 'HHREF'));
        const codeDoc = {
          code,
          resellerId: targetResellerId,
          referrerUid: caller.uid,
          referrerEmail: caller.email,
          active: true,
        };

        await db.createDoc(`referralCodes/${code}`, codeDoc, caller.idToken);
        res.status(201).json({ referralCode: codeDoc });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/admin/referrals',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const rows = await db.runQuery({ collectionId: 'referrals', limit: 100 }, caller.idToken);
        const referrals = rows
          .map((r) => ({ referralId: r.id, ...r.data }) as ReferralRecord)
          .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));

        res.status(200).json({ referrals });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admin/referrals/:referralId/review',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const parsed = adminReferralReviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid referral moderation decision.');
        }

        const caller = req.firebaseAuth!;
        const db = getFirestore();
        await assertAdmin(caller, db);

        const referralId = req.params.referralId;
        const refDoc = await db.getDoc(`referrals/${referralId}`, caller.idToken);
        if (!refDoc) {
          throw new ApiHttpError(404, 'REFERRAL_NOT_FOUND', 'Referral record not found.');
        }

        const updateData = {
          status: parsed.data.decision,
          rewardAmountKobo:
            parsed.data.decision === 'rejected_abuse' ? 0 : Number(refDoc.rewardAmountKobo ?? 0),
          rejectionReason: parsed.data.rejectionReason,
        };

        const nowMs = Date.now();
        const logId = `log_${nowMs}_refadm`;
        await db.commitWrites(
          [
            {
              type: 'update',
              docPath: `referrals/${referralId}`,
              data: updateData,
              updateFields: Object.keys(updateData),
              serverTimestamps: ['updatedAt'],
            },
            {
              type: 'create',
              docPath: `auditLogs/${logId}`,
              data: {
                logId,
                actorUid: caller.uid,
                action: `admin_referral_${parsed.data.decision}`,
                resourceType: 'referral',
                resourceId: referralId,
                environment: 'sandbox',
                summary: `Admin reviewed referral ${referralId}: ${parsed.data.decision}.`,
              },
              serverTimestamps: ['createdAt', 'updatedAt'],
            },
          ],
          caller.idToken,
        );

        const updated = await db.getDoc(`referrals/${referralId}`, caller.idToken);
        res.status(200).json({ referral: updated });
      } catch (err) {
        next(err);
      }
    },
  );

  // Public non-PII Tracking Visit Recorder & Store Notice Reader (Strictly guards private draft stores!)
  router.post('/public/tracking/:token/visit', authRateLimiter, async (req, res, next) => {
    try {
      const parsed = publicTrackingVisitSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Visitor token is required.');
      }

      const db = getFirestore();
      const token = req.params.token.trim();
      const linkRows = await db.runQuery({
        collectionId: 'trackingLinks',
        filters: [
          { field: 'token', op: 'EQUAL', value: token },
          { field: 'active', op: 'EQUAL', value: true },
          { field: 'storePublishedStatus', op: 'EQUAL', value: 'active' },
        ],
        limit: 5,
      });

      const match = linkRows[0];
      if (!match || !match.data.active) {
        throw new ApiHttpError(404, 'TRACKING_LINK_INACTIVE', 'Tracking link not found or inactive.');
      }
      if (match.data.storePublishedStatus !== 'active') {
        throw new ApiHttpError(
          403,
          'STORE_PRIVATE_DRAFT',
          'This storefront is currently a private draft and cannot be visited publicly.',
        );
      }

      const utcDate = new Date().toISOString().slice(0, 10);
      const dedupeId = computeTrackingVisitDedupeId(match.id, parsed.data.visitorToken, utcDate);
      const existingVisit = await db.getDoc(`trackingVisits/${dedupeId}`).catch(() => null);

      const currentTotal = Number(match.data.totalVisits ?? 0) + 1;
      if (existingVisit) {
        await db.updateDocFields(`trackingLinks/${match.id}`, { totalVisits: currentTotal });
        res.status(200).json({
          countedUniqueVisit: false,
          duplicateProtected: true,
          destinationPath: match.data.destinationPath,
        });
        return;
      }

      const nextUnique = Number(match.data.uniqueVisits ?? 0) + 1;
      await db.commitWrites([
        {
          type: 'create',
          docPath: `trackingVisits/${dedupeId}`,
          data: {
            visitId: dedupeId,
            linkId: match.id,
            resellerId: match.data.resellerId,
            token,
            utcDate,
          },
          serverTimestamps: ['createdAt', 'updatedAt'],
        },
        {
          type: 'update',
          docPath: `trackingLinks/${match.id}`,
          data: { totalVisits: currentTotal, uniqueVisits: nextUnique },
          updateFields: ['totalVisits', 'uniqueVisits'],
          serverTimestamps: ['updatedAt'],
        },
      ]);

      res.status(201).json({
        countedUniqueVisit: true,
        duplicateProtected: false,
        destinationPath: match.data.destinationPath,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/public/stores/:slug/notice', authRateLimiter, async (req, res, next) => {
    try {
      const db = getFirestore();
      const slug = sanitizeStoreSlug(req.params.slug);
      if (!slug) {
        res.status(200).json({ available: false, notice: null });
        return;
      }

      const rows = await db.runQuery({
        collectionId: 'storeNotices',
        filters: [
          { field: 'storeSlug', op: 'EQUAL', value: slug },
          { field: 'isPublicStoreActive', op: 'EQUAL', value: true },
          { field: 'enabled', op: 'EQUAL', value: true },
        ],
        limit: 5,
      });

      const match = rows[0];
      if (!match || !match.data.isPublicStoreActive) {
        res.status(200).json({
          available: false,
          reason: 'Storefront is currently a private draft or has no public notice.',
          notice: null,
        });
        return;
      }

      const notice = match.data as unknown as StoreNoticeRecord;
      if (!isStoreNoticeCurrentlyActive(notice)) {
        res.status(200).json({ available: true, notice: null });
        return;
      }

      res.status(200).json({
        available: true,
        notice: {
          title: notice.title,
          message: notice.message,
          tone: notice.tone,
          expiresAt: notice.expiresAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // M9 — ANALYTICS, SMART PROFIT ENGINE, AND CSV REPORTS (PRO GATED)
  // =========================================================================

  const assertActiveOrProFeature = (
    entitlements: ReturnType<typeof evaluateSubscriptionEntitlements>,
    requiresPro: boolean,
    featureName: string,
  ) => {
    if (entitlements.effectiveStatus === 'expired') {
      throw new ApiHttpError(
        403,
        'SUBSCRIPTION_EXPIRED',
        `Your sandbox subscription has expired. Renew your plan to use ${featureName}.`,
      );
    }
    if (!entitlements.canCreateNewSales || !entitlements.planId) {
      throw new ApiHttpError(
        403,
        'SUBSCRIPTION_INACTIVE',
        `Verify an active sandbox subscription before accessing ${featureName}.`,
      );
    }
    if (requiresPro && !entitlements.canAccessSmartProfitEngine) {
      throw new ApiHttpError(
        403,
        'PRO_PLAN_REQUIRED',
        `${featureName} requires an active Pro sandbox subscription (₦18,000/month). Upgrade from Starter on the Checkout page.`,
      );
    }
  };

  const loadResellerAnalyticsContext = async (
    db: FirestoreClient,
    uid: string,
    idToken: string,
  ) => {
    const [
      rawSub,
      storeDoc,
      catalog,
      orderRows,
      ledgerRows,
      withdrawalRows,
      linkRows,
      visitRows,
      refRows,
      custOverrideRows,
    ] = await Promise.all([
      db.getDoc(`subscriptions/${uid}`, idToken).catch(() => null),
      db.getDoc(`stores/${uid}`, idToken).catch(() => null),
      loadMergedCatalog(db, idToken),
      db.runQuery(
        {
          collectionId: 'orders',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 500,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'ledgerTransactions',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 500,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'withdrawals',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 500,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'trackingLinks',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 200,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'trackingVisits',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 1000,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'referrals',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 500,
        },
        idToken,
      ),
      db.runQuery(
        {
          collectionId: 'customerRecords',
          filters: [{ field: 'resellerId', op: 'EQUAL', value: uid }],
          limit: 500,
        },
        idToken,
      ),
    ]);

    const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
    const orders = orderRows.map((r) => ({ orderId: r.id, ...r.data }) as OrderRecord);
    const ledgerTransactions = ledgerRows.map(
      (r) => ({ transactionId: r.id, ...r.data }) as LedgerTransactionRecord,
    );
    const withdrawals = withdrawalRows.map(
      (r) => ({ withdrawalId: r.id, ...r.data }) as WithdrawalRecord,
    );
    const trackingLinks = linkRows.map((r) => ({ linkId: r.id, ...r.data }) as TrackingLinkRecord);
    const trackingVisits = visitRows.map((r) => ({ visitId: r.id, ...r.data }) as TrackingVisitRecord);
    const referrals = refRows.map((r) => ({ referralId: r.id, ...r.data }) as ReferralRecord);
    const customerOverrides = custOverrideRows.map(
      (r) => ({ customerKey: r.id, ...r.data }) as CustomerOverrideRecord,
    );

    return {
      entitlements,
      storeDraft: storeDoc as Partial<StoreDraftState> | null,
      catalog,
      orders,
      ledgerTransactions,
      withdrawals,
      trackingLinks,
      trackingVisits,
      referrals,
      customerOverrides,
    };
  };

  router.get(
    '/analytics/overview',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        assertNoForeignTenantOverride(req, caller.uid);

        const parsed = analyticsQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid analytics filter parameters.',
          );
        }
        validateCustomDateRangeParams(parsed.data);

        const db = getFirestore();
        const ctx = await loadResellerAnalyticsContext(db, caller.uid, caller.idToken);
        const filters: AnalyticsFilterInput = parsed.data;

        const report = buildBusinessAnalyticsReport({
          resellerId: caller.uid,
          orders: ctx.orders,
          catalog: ctx.catalog,
          trackingLinks: ctx.trackingLinks,
          trackingVisits: ctx.trackingVisits,
          referrals: ctx.referrals,
          customerOverrides: ctx.customerOverrides,
          filters,
        });

        res.status(200).json({
          entitlements: ctx.entitlements,
          hasProAnalytics: ctx.entitlements.canAccessProCategories,
          hasSmartProfitAccess: ctx.entitlements.canAccessSmartProfitEngine,
          canExportFullReports: ctx.entitlements.canExportFullReports,
          report,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/analytics/smart-profit',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        assertNoForeignTenantOverride(req, caller.uid);

        const parsed = smartProfitQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid Smart Profit Engine filter parameters.',
          );
        }
        validateCustomDateRangeParams(parsed.data);

        const db = getFirestore();
        const ctx = await loadResellerAnalyticsContext(db, caller.uid, caller.idToken);
        assertActiveOrProFeature(ctx.entitlements, true, 'Smart Profit Engine');

        const report = buildSmartProfitEngineReport({
          resellerId: caller.uid,
          orders: ctx.orders,
          ledgerTransactions: ctx.ledgerTransactions,
          withdrawals: ctx.withdrawals,
          catalog: ctx.catalog,
          planId: ctx.entitlements.planId ?? 'pro',
          storeDraft: ctx.storeDraft
            ? {
                defaultMarkupPercent: Number(ctx.storeDraft.defaultMarkupPercent ?? 50),
                productPriceOverrides: ctx.storeDraft.productPriceOverrides ?? {},
              }
            : null,
          filters: parsed.data,
          referrals: ctx.referrals,
          customerOverrides: ctx.customerOverrides,
          trendGranularity: parsed.data.granularity,
          otherCostPerOrderKobo: parsed.data.otherCostPerOrderKobo,
          otherCostPerUnitKobo: parsed.data.otherCostPerUnitKobo,
        });

        if (!report.actualProfit.reconciledFromLedger) {
          console.warn('[HUSTLE_HUB][RECONCILIATION_DISCREPANCY]', {
            resellerId: caller.uid,
            errorCount: report.actualProfit.reconciliation.errorCount,
            codes: report.actualProfit.reconciliation.discrepancies
              .filter((d) => d.severity === 'error')
              .map((d) => d.code),
          });
        }

        res.status(200).json({
          entitlements: ctx.entitlements,
          report,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/analytics/simulate-profit',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        assertNoForeignTenantOverride(req, caller.uid);

        const parsed = simulateProfitSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid profit simulation payload.',
          );
        }

        const db = getFirestore();
        const rawSub = await db
          .getDoc(`subscriptions/${caller.uid}`, caller.idToken)
          .catch(() => null);
        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        assertActiveOrProFeature(entitlements, true, 'Smart Profit Engine Simulator');

        const simulation = calculateSmartProfitOptionAKobo({
          unitCostKobo: parsed.data.unitCostKobo,
          unitSellingPriceKobo: parsed.data.unitSellingPriceKobo,
          monthlyUnits: parsed.data.monthlyUnits,
          unitsPerOrder: parsed.data.unitsPerOrder,
          platformFeeRateBps: parsed.data.platformFeeRateBps,
          otherCostPerOrderKobo: parsed.data.otherCostPerOrderKobo,
          otherCostPerUnitKobo: parsed.data.otherCostPerUnitKobo,
        });

        const targetScenario =
          typeof parsed.data.targetNetMarginPercent === 'number'
            ? computeCustomTargetMarginScenario({
                unitCostKobo: parsed.data.unitCostKobo,
                targetNetMarginPercent: parsed.data.targetNetMarginPercent,
                monthlyUnits: parsed.data.monthlyUnits,
                unitsPerOrder: parsed.data.unitsPerOrder,
                platformFeeRateBps: parsed.data.platformFeeRateBps,
                otherCostPerOrderKobo: parsed.data.otherCostPerOrderKobo,
                otherCostPerUnitKobo: parsed.data.otherCostPerUnitKobo,
              })
            : null;

        res.status(200).json({
          simulation,
          ...(targetScenario ? { targetScenario } : {}),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // =========================================================================
  // M10 — VIRTUAL NUMBERS EXPANSION (125+ COUNTRIES, STARTER & PRO ELIGIBLE)
  // =========================================================================

  router.get(
    '/virtual-numbers/countries',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const parsed = virtualNumberCountriesQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid virtual number countries filter.',
          );
        }

        const db = getFirestore();
        const targetStoreId = parsed.data.storeId || caller.uid;
        const isPublicAudience =
          parsed.data.audience === 'public' || targetStoreId !== caller.uid;
        const includeSupplierCostForReseller = !isPublicAudience;

        const [rawSub, storeDoc] = await Promise.all([
          db.getDoc(`subscriptions/${targetStoreId}`, caller.idToken).catch(() => null),
          db.getDoc(`stores/${targetStoreId}`, caller.idToken).catch(() => null),
        ]);

        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const effectivePlan: 'starter' | 'pro' =
          entitlements.planId ??
          (storeDoc?.intendedPlanId === 'pro' ? 'pro' : 'starter');
        const markupPercent = Number(storeDoc?.defaultMarkupPercent ?? 50);
        const priceOverrides =
          (storeDoc?.productPriceOverrides as Record<string, number> | undefined) ?? {};

        const directory = buildVirtualNumberDirectoryList({
          planId: effectivePlan,
          markupPercent,
          priceOverrides,
          includeSupplierCostForReseller,
        });

        const validRegion =
          parsed.data.region === 'All' ||
          VIRTUAL_NUMBER_REGIONS.includes(parsed.data.region as VirtualNumberRegion)
            ? (parsed.data.region as VirtualNumberRegion | 'All')
            : 'All';

        const paginated = filterAndPaginateVirtualNumberCountries(directory, {
          search: parsed.data.search,
          region: validRegion,
          letter: parsed.data.letter,
          availability: parsed.data.availability as VirtualNumberAvailabilityStatus | 'all',
          popularOnly: parsed.data.popularOnly === 'true',
          sortBy: parsed.data.sortBy,
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
        });

        const items = includeSupplierCostForReseller
          ? paginated.items
          : paginated.items.map((item) => ({
              ...item,
              startingSupplierCostKobo: null,
            }));

        res.status(200).json({
          eligibleForVirtualNumbers: true,
          effectivePlan,
          entitlementStatus: entitlements.effectiveStatus,
          regions: VIRTUAL_NUMBER_REGIONS,
          totalSupportedDirectoryCountries: directory.length,
          ...paginated,
          items,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/virtual-numbers/countries/:isoCode/availability',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const isoCode = String(req.params.isoCode || '').trim().toUpperCase();
        const audience = req.query.audience === 'public' ? 'public' : 'reseller';
        const requestedStoreId =
          typeof req.query.storeId === 'string' && req.query.storeId.trim()
            ? req.query.storeId.trim()
            : caller.uid;

        const includeSupplierCostForReseller =
          audience !== 'public' && requestedStoreId === caller.uid;

        const db = getFirestore();
        const [rawSub, storeDoc] = await Promise.all([
          db.getDoc(`subscriptions/${requestedStoreId}`, caller.idToken).catch(() => null),
          db.getDoc(`stores/${requestedStoreId}`, caller.idToken).catch(() => null),
        ]);
        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        const effectivePlan: 'starter' | 'pro' =
          entitlements.planId ??
          (storeDoc?.intendedPlanId === 'pro' ? 'pro' : 'starter');
        const markupPercent = Number(storeDoc?.defaultMarkupPercent ?? 50);
        const priceOverrides =
          (storeDoc?.productPriceOverrides as Record<string, number> | undefined) ?? {};

        let summary;
        try {
          summary = await virtualNumbersAdapter.getCountryServices({
            isoCode,
            planId: effectivePlan,
            markupPercent,
            priceOverrides,
            includeSupplierCostForReseller,
          });
        } catch (err) {
          if (err instanceof VirtualNumberSupplierError) {
            throw new ApiHttpError(err.statusCode, err.code, err.message);
          }
          throw err;
        }

        res.status(200).json({
          eligibleForVirtualNumbers: true,
          effectivePlan,
          entitlementStatus: entitlements.effectiveStatus,
          environment: virtualNumbersAdapter.environment,
          liveSupplierConnected: virtualNumbersAdapter.isLiveSupplier,
          summary,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/virtual-numbers/check-availability',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        const parsed = virtualNumberCheckSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid availability check payload.',
          );
        }

        const db = getFirestore();
        const targetStoreId = parsed.data.storeId || caller.uid;
        const [rawSub, storeDoc] = await Promise.all([
          db.getDoc(`subscriptions/${targetStoreId}`, caller.idToken).catch(() => null),
          db.getDoc(`stores/${targetStoreId}`, caller.idToken).catch(() => null),
        ]);
        const entitlements = evaluateSubscriptionEntitlements(rawSub as SubscriptionRecord | null);
        // Virtual numbers work on BOTH Starter and Pro active plans
        if (entitlements.effectiveStatus === 'expired') {
          throw new ApiHttpError(
            403,
            'SUBSCRIPTION_EXPIRED',
            'Your subscription has expired. Renew Starter or Pro to verify live checkout availability.',
          );
        }
        if (!entitlements.canCreateNewSales || !entitlements.planId) {
          throw new ApiHttpError(
            403,
            'SUBSCRIPTION_INACTIVE',
            'Activate a Starter or Pro sandbox subscription before verifying checkout availability.',
          );
        }

        let avail;
        try {
          avail = await virtualNumbersAdapter.checkAvailability({
            isoCode: parsed.data.isoCode,
            serviceCode: parsed.data.serviceCode,
            numberType: parsed.data.numberType,
          });
        } catch (err) {
          if (err instanceof VirtualNumberSupplierError) {
            throw new ApiHttpError(err.statusCode, err.code, err.message);
          }
          throw err;
        }

        const includeSupplierCostForReseller = targetStoreId === caller.uid;
        const markupPercent = Number(storeDoc?.defaultMarkupPercent ?? 50);
        const overrides = (storeDoc?.productPriceOverrides as Record<string, number> | undefined) ?? {};
        const overrideNaira = overrides[`vn:${avail.isoCode}:${avail.serviceCode}`] ?? overrides['prod-01'];

        const pricing =
          avail.available && avail.supplierCostKobo
            ? computeVirtualNumberPricingBreakdown({
                supplierCostKobo: avail.supplierCostKobo,
                suggestedSellingPriceKobo: avail.suggestedSellingPriceKobo,
                planId: entitlements.planId,
                markupPercent,
                overrideNaira,
                includeSupplierCostForReseller,
              })
            : null;

        if (pricing && !pricing.isCheckoutViable) {
          throw new ApiHttpError(
            422,
            'INSUFFICIENT_SELLING_MARGIN',
            'Store markup price does not cover corridor supply cost plus 2.5% platform and estimated Paystack fees.',
          );
        }

        res.status(200).json({
          verified: true,
          eligiblePlan: entitlements.planId,
          available: avail.available,
          availabilityStatus: avail.availabilityStatus,
          isoCode: avail.isoCode,
          countryName: avail.countryName,
          dialCode: avail.dialCode,
          serviceCode: avail.serviceCode,
          serviceLabel: avail.serviceLabel,
          numberType: avail.numberType,
          isDemoData: avail.isDemoData,
          liveSupplierConnected: avail.liveSupplierConnected,
          statusReason: avail.statusReason,
          estimatedFulfilmentTime: avail.estimatedFulfilmentTime,
          pricing,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Public customer storefront directory & country availability (strictly redacts all supplier costs & IDs)
  router.get('/public/virtual-numbers/countries', authRateLimiter, async (req, res, next) => {
    try {
      const parsed = virtualNumberCountriesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid public country filter parameters.');
      }

      const directory = buildVirtualNumberDirectoryList({
        planId: 'starter',
        markupPercent: 50,
        includeSupplierCostForReseller: false,
      });

      const validRegion =
        parsed.data.region === 'All' ||
        VIRTUAL_NUMBER_REGIONS.includes(parsed.data.region as VirtualNumberRegion)
          ? (parsed.data.region as VirtualNumberRegion | 'All')
          : 'All';

      const paginated = filterAndPaginateVirtualNumberCountries(directory, {
        search: parsed.data.search,
        region: validRegion,
        letter: parsed.data.letter,
        availability: parsed.data.availability as VirtualNumberAvailabilityStatus | 'all',
        popularOnly: parsed.data.popularOnly === 'true',
        sortBy: parsed.data.sortBy,
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
      });

      res.status(200).json({
        regions: VIRTUAL_NUMBER_REGIONS,
        totalSupportedDirectoryCountries: directory.length,
        ...paginated,
        items: paginated.items.map((item) => ({
          ...item,
          startingSupplierCostKobo: null,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/public/virtual-numbers/countries/:isoCode/availability',
    authRateLimiter,
    async (req, res, next) => {
      try {
        const isoCode = String(req.params.isoCode || '').trim().toUpperCase();
        if (!getVirtualNumberCountryByIso(isoCode)) {
          throw new ApiHttpError(404, 'COUNTRY_NOT_FOUND', 'Country code not found.');
        }

        const summary = await virtualNumbersAdapter.getCountryServices({
          isoCode,
          planId: 'starter',
          markupPercent: 50,
          includeSupplierCostForReseller: false,
        });

        res.status(200).json({
          environment: virtualNumbersAdapter.environment,
          liveSupplierConnected: virtualNumbersAdapter.isLiveSupplier,
          summary,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/reports/export',
    authRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    async (req, res, next) => {
      try {
        const caller = req.firebaseAuth!;
        assertNoForeignTenantOverride(req, caller.uid);

        const parsed = exportReportQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiHttpError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Invalid CSV export parameters.',
          );
        }
        validateCustomDateRangeParams(parsed.data);

        const db = getFirestore();
        const ctx = await loadResellerAnalyticsContext(db, caller.uid, caller.idToken);

        const reportType = parsed.data.type;
        const requiresPro = reportType !== 'pnl';
        const featureName = requiresPro
          ? `Full "${reportType}" Analytics CSV Export`
          : 'Profit & Loss CSV Export';
        assertActiveOrProFeature(ctx.entitlements, requiresPro, featureName);

        const report = buildBusinessAnalyticsReport({
          resellerId: caller.uid,
          orders: ctx.orders,
          catalog: ctx.catalog,
          trackingLinks: ctx.trackingLinks,
          trackingVisits: ctx.trackingVisits,
          referrals: ctx.referrals,
          customerOverrides: ctx.customerOverrides,
          filters: parsed.data,
        });

        const exported = buildAnalyticsCsvExport({
          reportType,
          report,
        });

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(exported.csv);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
