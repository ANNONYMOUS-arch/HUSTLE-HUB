import { DEFAULT_PLATFORM_FEE_BPS } from './catalog.ts';
import type { LedgerEntryLine, LedgerTransactionRecord } from './ledger.ts';
import {
  evaluateSubscriptionEntitlements,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  INTRO_MONTHLY_PROMO_CODE,
  type PaymentStatus,
  type SubscriptionEntitlements,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from './payments.ts';

export type AdminAuthoritySource = 'admin_marker' | 'bootstrap_email' | 'none';

export interface AdminOverviewPlatformMetrics {
  totalUsers: number;
  totalResellers: number;
  totalStores: number;
  activeSubscriptions: number;
  starterSubscribers: number;
  proSubscribers: number;
  totalOrders: number;
  successfulOrders: number;
  failedOrders: number;
  pendingOrders: number;
}

export interface AdminOverviewFinancialMetrics {
  platformFeeRateBps: number;
  hasLedgerData: boolean;
  ledgerTransactionCount: number;
  recordedGrossVolumeKobo: number;
  recordedPlatformFeesKobo: number;
  recordedGatewayFeesKobo: number;
  recordedSupplierCostsKobo: number;
  recordedResellerEarningsKobo: number;
  recordedResellerAvailableKobo: number;
  recordedResellerPendingKobo: number;
  recordedResellerSettledPayoutsKobo: number;
  recordedRefundReversalsKobo: number;
  actualCollectedRevenueKobo: number;
  sandboxSubscriptionRevenueKobo: number;
  sandboxSubscriptionPaymentCount: number;
  pendingRefundsCount: number;
  pendingRefundsKobo: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsKobo: number;
}

export interface AdminOverviewOperationalMetrics {
  pendingSupplierApprovals: number;
  pendingProductApprovals: number;
  pendingRefunds: number;
  pendingWithdrawals: number;
  activeWithdrawals: number;
  failedOrdersRequiringAttention: number;
}

export interface AdminTimeSeriesPoint {
  date: string;
  label: string;
  count: number;
}

export interface AdminOrderTrendPoint {
  date: string;
  label: string;
  orders: number;
  volumeKobo: number;
}

export interface AdminDistributionPoint {
  key: string;
  name: string;
  count: number;
  fill: string;
}

export interface AdminPlatformFeeTrendPoint {
  date: string;
  label: string;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
}

export interface AdminActivityLogItem {
  logId: string;
  actorUid: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  createdAt: string;
}

export interface AdminOverviewResponse {
  status: 'ok';
  adminUid: string;
  adminEmail: string;
  adminAuthority: AdminAuthoritySource;
  hasAdminMarker: boolean;
  environment: 'sandbox';
  generatedAt: string;
  platform: AdminOverviewPlatformMetrics;
  financial: AdminOverviewFinancialMetrics;
  operational: AdminOverviewOperationalMetrics;
  charts: {
    userRegistrationTrend: AdminTimeSeriesPoint[];
    orderActivityTrend: AdminOrderTrendPoint[];
    subscriptionDistribution: AdminDistributionPoint[];
    platformFeeTrend: AdminPlatformFeeTrendPoint[];
  };
  recentActivity: AdminActivityLogItem[];
  meta: {
    scanCapPerCollection: number;
    truncatedCollections: string[];
    basisNote: string;
  };
}

export interface AdminUserDirectoryRow {
  uid: string;
  fullName: string;
  email: string;
  role: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  subscriptionPlan: 'starter' | 'pro' | null;
  subscriptionStatus: SubscriptionStatus;
  hasStore: boolean;
  storeName: string;
  createdAt: string;
}

export interface AdminUsersListResponse {
  items: AdminUserDirectoryRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  environment: 'sandbox';
}

export interface AdminUserOrderSummaryItem {
  orderId: string;
  productName: string;
  category: string;
  orderStatus: string;
  paymentStatus: string;
  totalAmountKobo: number;
  resellerEarningsKobo: number;
  createdAt: string;
}

export interface AdminPolicyAcceptanceItem {
  acceptanceId: string;
  policyType: string;
  policyVersion: string;
  termsVersion: string;
  privacyPolicyVersion: string;
  acceptanceSource: string;
  acceptedAt: string;
}

export interface AdminUserDetailResponse {
  environment: 'sandbox';
  user: {
    uid: string;
    fullName: string;
    email: string;
    role: string;
    emailVerified: boolean;
    onboardingCompleted: boolean;
    intendedPlanId: string;
    intendedBillingPeriod: string;
    createdAt: string;
    updatedAt: string;
  };
  store: {
    storeName: string;
    storeSlug: string;
    description: string;
    wizardStep: number;
    onboardingCompleted: boolean;
    updatedAt: string;
  } | null;
  subscription: {
    record: {
      planId: string;
      billingPeriod: string;
      status: SubscriptionStatus;
      effectiveStatus: SubscriptionStatus;
      amountKobo: number;
      renewalAmountKobo: number;
      introPromoApplied: boolean;
      introPromoRedeemed: boolean;
      cancelAtPeriodEnd: boolean;
      cancelledAt: string;
      startedAt: string;
      expiresAt: string;
    } | null;
    entitlements: SubscriptionEntitlements;
  };
  orderSummary: {
    totalOrders: number;
    completedOrders: number;
    failedOrders: number;
    pendingOrders: number;
    refundedOrders: number;
    totalVolumeKobo: number;
    recentOrders: AdminUserOrderSummaryItem[];
  };
  recentActivity: AdminActivityLogItem[];
  policyAcceptances: AdminPolicyAcceptanceItem[];
  truncatedSources: string[];
}

export interface AdminSubscriptionRow {
  uid: string;
  subscriberName: string;
  subscriberEmail: string;
  planId: 'starter' | 'pro';
  billingPeriod: 'monthly' | 'quarterly' | 'yearly';
  recordedStatus: SubscriptionStatus;
  effectiveStatus: SubscriptionStatus;
  amountKobo: number;
  originalAmountKobo: number;
  discountAmountKobo: number;
  renewalAmountKobo: number;
  introPromoApplied: boolean;
  introPromoCode: string;
  introPromoRedeemed: boolean;
  cancelAtPeriodEnd: boolean;
  cancelledAt: string;
  cancellationReason: string;
  lastPaymentRef: string;
  startedAt: string;
  expiresAt: string;
  updatedAt: string;
  paymentCount: number;
}

export interface AdminSubscriptionsListResponse {
  items: AdminSubscriptionRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  environment: 'sandbox';
  pricingReference: {
    starterMonthlyKobo: number;
    starterIntroMonthlyKobo: number;
    proMonthlyKobo: number;
    proIntroMonthlyKobo: number;
    introPromoCode: string;
    introDiscountPercent: number;
  };
}

export interface AdminSubscriptionPaymentRow {
  reference: string;
  uid: string;
  subscriberName: string;
  subscriberEmail: string;
  planId: 'starter' | 'pro';
  billingPeriod: 'monthly' | 'quarterly' | 'yearly';
  channel: string;
  provider: string;
  status: PaymentStatus;
  amountKobo: number;
  originalAmountKobo: number;
  discountAmountKobo: number;
  renewalAmountKobo: number;
  introPromoApplied: boolean;
  introPromoCode: string;
  serverVerified: boolean;
  liveChargeExecuted: boolean;
  createdAt: string;
  verifiedAt: string;
  expiresAt: string;
}

export interface AdminSubscriptionPaymentsListResponse {
  items: AdminSubscriptionPaymentRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  environment: 'sandbox';
}

export interface AdminSubscriptionDetailResponse {
  environment: 'sandbox';
  subscription: AdminSubscriptionRow;
  entitlements: SubscriptionEntitlements;
  payments: AdminSubscriptionPaymentRow[];
  paymentsTruncated: boolean;
}

export interface AdminPromoRedemptionRow {
  redemptionId: string;
  promoCode: string;
  uid: string;
  subscriberName: string;
  subscriberEmail: string;
  planId: 'starter' | 'pro';
  paymentRef: string;
  originalAmountKobo: number;
  discountAmountKobo: number;
  discountedAmountKobo: number;
  redeemedAt: string;
}

export interface AdminPromoRedemptionsListResponse {
  items: AdminPromoRedemptionRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  environment: 'sandbox';
}

export interface AdminRawDoc {
  id: string;
  data: Record<string, unknown>;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function toIsoDateKey(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

function formatShortDateLabel(isoDate: string): string {
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return isoDate;
  return new Date(ms).toLocaleDateString('en-NG', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function sortByTimestampDesc(a: string, b: string): number {
  const ta = a ? Date.parse(a) : 0;
  const tb = b ? Date.parse(b) : 0;
  const safeA = Number.isFinite(ta) ? ta : 0;
  const safeB = Number.isFinite(tb) ? tb : 0;
  return safeB - safeA;
}

function readLedgerEntries(raw: Record<string, unknown>): LedgerEntryLine[] {
  if (!Array.isArray(raw.entries)) return [];
  const lines: LedgerEntryLine[] = [];
  for (const item of raw.entries) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const amountKobo = asNumber(entry.amountKobo, 0);
    const direction = entry.direction === 'debit' ? 'debit' : entry.direction === 'credit' ? 'credit' : null;
    const accountCode = asString(entry.accountCode);
    if (!direction || !accountCode || amountKobo <= 0) continue;
    lines.push({
      accountCode: accountCode as LedgerEntryLine['accountCode'],
      direction,
      amountKobo: Math.trunc(amountKobo),
      memo: asString(entry.memo),
    });
  }
  return lines;
}

export function sanitizeAdminActivityLog(doc: AdminRawDoc): AdminActivityLogItem {
  const d = doc.data;
  return {
    logId: asString(d.logId, doc.id),
    actorUid: asString(d.actorUid),
    action: asString(d.action),
    resourceType: asString(d.resourceType),
    resourceId: asString(d.resourceId),
    summary: asString(d.summary),
    createdAt: asString(d.createdAt),
  };
}

export function sanitizeAdminPolicyAcceptance(doc: AdminRawDoc): AdminPolicyAcceptanceItem {
  const d = doc.data;
  const termsVersion = asString(d.termsVersion);
  const privacyPolicyVersion = asString(d.privacyPolicyVersion);
  const policyVersion =
    asString(d.policyVersion) ||
    [termsVersion ? `Terms ${termsVersion}` : '', privacyPolicyVersion ? `Privacy ${privacyPolicyVersion}` : '']
      .filter(Boolean)
      .join(' · ') ||
    asString(d.version);
  return {
    acceptanceId: asString(d.acceptanceId, doc.id),
    policyType: asString(d.policyType || d.documentType || 'terms_and_privacy'),
    policyVersion,
    termsVersion,
    privacyPolicyVersion,
    acceptanceSource: asString(d.acceptanceSource || d.source),
    acceptedAt: asString(d.acceptedAt || d.createdAt),
  };
}

export function sanitizeAdminSubscriptionPayment(
  doc: AdminRawDoc,
  userMap: Map<string, { fullName: string; email: string }>,
): AdminSubscriptionPaymentRow {
  const d = doc.data;
  const uid = asString(d.uid);
  const user = userMap.get(uid);
  const planId: 'starter' | 'pro' = d.planId === 'pro' ? 'pro' : 'starter';
  const billingPeriod: 'monthly' | 'quarterly' | 'yearly' =
    d.billingPeriod === 'yearly'
      ? 'yearly'
      : d.billingPeriod === 'quarterly'
        ? 'quarterly'
        : 'monthly';
  const rawStatus = asString(d.status, 'pending');
  const status: PaymentStatus =
    rawStatus === 'successful' ||
    rawStatus === 'failed' ||
    rawStatus === 'expired' ||
    rawStatus === 'refunded'
      ? rawStatus
      : 'pending';

  // Intentionally omits `serverProof` and `idempotencyKey`.
  return {
    reference: asString(d.reference, doc.id),
    uid,
    subscriberName: user?.fullName ?? '',
    subscriberEmail: user?.email ?? '',
    planId,
    billingPeriod,
    channel: asString(d.channel, 'unknown'),
    provider: asString(d.provider, 'paystack'),
    status,
    amountKobo: Math.trunc(asNumber(d.amountKobo)),
    originalAmountKobo: Math.trunc(asNumber(d.originalAmountKobo, asNumber(d.amountKobo))),
    discountAmountKobo: Math.trunc(asNumber(d.discountAmountKobo)),
    renewalAmountKobo: Math.trunc(asNumber(d.renewalAmountKobo, asNumber(d.amountKobo))),
    introPromoApplied: asBoolean(d.introPromoApplied),
    introPromoCode: asString(d.introPromoCode),
    serverVerified: asBoolean(d.serverVerified),
    liveChargeExecuted: asBoolean(d.liveChargeExecuted),
    createdAt: asString(d.createdAt),
    verifiedAt: asString(d.verifiedAt),
    expiresAt: asString(d.expiresAt),
  };
}

export function sanitizeAdminPromoRedemption(
  doc: AdminRawDoc,
  userMap: Map<string, { fullName: string; email: string }>,
): AdminPromoRedemptionRow {
  const d = doc.data;
  const uid = asString(d.uid);
  const user = userMap.get(uid);
  const planId: 'starter' | 'pro' = d.planId === 'pro' ? 'pro' : 'starter';
  // Intentionally omits raw `emailHash` to minimize personal/hash exposure.
  return {
    redemptionId: doc.id,
    promoCode: asString(d.promoCode, INTRO_MONTHLY_PROMO_CODE),
    uid,
    subscriberName: user?.fullName ?? '',
    subscriberEmail: user?.email ?? '',
    planId,
    paymentRef: asString(d.paymentRef),
    originalAmountKobo: Math.trunc(asNumber(d.originalAmountKobo)),
    discountAmountKobo: Math.trunc(asNumber(d.discountAmountKobo)),
    discountedAmountKobo: Math.trunc(asNumber(d.discountedAmountKobo)),
    redeemedAt: asString(d.redeemedAt || d.createdAt),
  };
}

export function sanitizeAdminSubscriptionRow(
  doc: AdminRawDoc,
  userMap: Map<string, { fullName: string; email: string }>,
  paymentCounts: Map<string, number>,
  nowMs = Date.now(),
): { row: AdminSubscriptionRow; entitlements: SubscriptionEntitlements } {
  const d = doc.data;
  const uid = asString(d.uid, doc.id);
  const user = userMap.get(uid);
  const planId: 'starter' | 'pro' = d.planId === 'pro' ? 'pro' : 'starter';
  const billingPeriod: 'monthly' | 'quarterly' | 'yearly' =
    d.billingPeriod === 'yearly'
      ? 'yearly'
      : d.billingPeriod === 'quarterly'
        ? 'quarterly'
        : 'monthly';
  const rawStatus = asString(d.status, 'inactive');
  const recordedStatus: SubscriptionStatus =
    rawStatus === 'active' ||
    rawStatus === 'pending' ||
    rawStatus === 'expired' ||
    rawStatus === 'cancelled'
      ? rawStatus
      : 'inactive';

  const entitlements = evaluateSubscriptionEntitlements(
    {
      uid,
      planId,
      billingPeriod,
      status: recordedStatus,
      cancelAtPeriodEnd: asBoolean(d.cancelAtPeriodEnd),
      expiresAt: asString(d.expiresAt),
    } as Partial<SubscriptionRecord>,
    nowMs,
  );

  return {
    entitlements,
    row: {
      uid,
      subscriberName: user?.fullName ?? '',
      subscriberEmail: user?.email ?? '',
      planId,
      billingPeriod,
      recordedStatus,
      effectiveStatus: entitlements.effectiveStatus,
      amountKobo: Math.trunc(asNumber(d.amountKobo)),
      originalAmountKobo: Math.trunc(asNumber(d.originalAmountKobo, asNumber(d.amountKobo))),
      discountAmountKobo: Math.trunc(asNumber(d.discountAmountKobo)),
      renewalAmountKobo: Math.trunc(asNumber(d.renewalAmountKobo, asNumber(d.amountKobo))),
      introPromoApplied: asBoolean(d.introPromoApplied),
      introPromoCode: asString(d.introPromoCode),
      introPromoRedeemed: asBoolean(d.introPromoRedeemed),
      cancelAtPeriodEnd: asBoolean(d.cancelAtPeriodEnd),
      cancelledAt: asString(d.cancelledAt),
      cancellationReason: asString(d.cancellationReason),
      lastPaymentRef: asString(d.lastPaymentRef),
      startedAt: asString(d.startedAt),
      expiresAt: asString(d.expiresAt),
      updatedAt: asString(d.updatedAt),
      paymentCount: paymentCounts.get(uid) ?? 0,
    },
  };
}

export function buildAdminOverviewSnapshot(params: {
  users: AdminRawDoc[];
  stores: AdminRawDoc[];
  subscriptions: AdminRawDoc[];
  subscriptionPayments: AdminRawDoc[];
  orders: AdminRawDoc[];
  refunds: AdminRawDoc[];
  ledgerTransactions: AdminRawDoc[];
  withdrawals: AdminRawDoc[];
  suppliers: AdminRawDoc[];
  products: AdminRawDoc[];
  auditLogs: AdminRawDoc[];
  scanCapPerCollection: number;
  truncatedCollections: string[];
  nowMs?: number;
}): Omit<
  AdminOverviewResponse,
  'status' | 'adminUid' | 'adminEmail' | 'adminAuthority' | 'hasAdminMarker'
> {
  const nowMs = params.nowMs ?? Date.now();

  // Platform: Users & Stores
  const totalUsers = params.users.length;
  const storeOwnerIds = new Set(params.stores.map((s) => asString(s.data.uid, s.id)));
  const totalStores = params.stores.length;
  let totalResellers = 0;
  const userRegBuckets = new Map<string, number>();

  for (const user of params.users) {
    const role = asString(user.data.role, 'reseller').toLowerCase();
    const uid = asString(user.data.uid, user.id);
    if (role === 'reseller' || storeOwnerIds.has(uid)) {
      totalResellers += 1;
    }
    const day = toIsoDateKey(user.data.createdAt);
    if (day) {
      userRegBuckets.set(day, (userRegBuckets.get(day) ?? 0) + 1);
    }
  }

  // Platform: Subscriptions
  let activeSubscriptions = 0;
  let starterSubscribers = 0;
  let proSubscribers = 0;
  let expiredSubs = 0;
  let cancelledSubs = 0;
  let otherSubs = 0;

  for (const sub of params.subscriptions) {
    const ent = evaluateSubscriptionEntitlements(
      {
        uid: asString(sub.data.uid, sub.id),
        planId: sub.data.planId === 'pro' ? 'pro' : 'starter',
        billingPeriod:
          sub.data.billingPeriod === 'yearly'
            ? 'yearly'
            : sub.data.billingPeriod === 'quarterly'
              ? 'quarterly'
              : 'monthly',
        status: asString(sub.data.status, 'inactive') as SubscriptionStatus,
        cancelAtPeriodEnd: asBoolean(sub.data.cancelAtPeriodEnd),
        expiresAt: asString(sub.data.expiresAt),
      } as Partial<SubscriptionRecord>,
      nowMs,
    );

    if (ent.effectiveStatus === 'active') {
      activeSubscriptions += 1;
      if (ent.planId === 'pro') {
        proSubscribers += 1;
      } else {
        starterSubscribers += 1;
      }
    } else if (ent.effectiveStatus === 'expired') {
      expiredSubs += 1;
    } else if (ent.effectiveStatus === 'cancelled') {
      cancelledSubs += 1;
    } else {
      otherSubs += 1;
    }
  }

  // Platform: Orders
  const totalOrders = params.orders.length;
  let successfulOrders = 0;
  let failedOrders = 0;
  let pendingOrders = 0;
  const orderBuckets = new Map<string, { orders: number; volumeKobo: number }>();

  for (const order of params.orders) {
    const status = asString(order.data.orderStatus);
    if (status === 'completed' || status === 'fulfilled') {
      successfulOrders += 1;
    } else if (status === 'failed') {
      failedOrders += 1;
    } else if (
      status === 'pending_payment' ||
      status === 'paid' ||
      status === 'processing' ||
      status === 'refund_pending'
    ) {
      pendingOrders += 1;
    }
    const day = toIsoDateKey(order.data.createdAt);
    if (day) {
      const prev = orderBuckets.get(day) ?? { orders: 0, volumeKobo: 0 };
      prev.orders += 1;
      prev.volumeKobo += Math.max(0, Math.trunc(asNumber(order.data.totalAmountKobo)));
      orderBuckets.set(day, prev);
    }
  }

  // Financial: Strictly from recorded `ledgerTransactions` entries (never gross * 2.5%).
  let recordedGrossVolumeKobo = 0;
  let recordedPlatformFeesKobo = 0;
  let recordedGatewayFeesKobo = 0;
  let recordedSupplierCostsKobo = 0;
  let recordedResellerAvailableKobo = 0;
  let recordedResellerPendingKobo = 0;
  let recordedResellerSettledPayoutsKobo = 0;
  let recordedResellerEarningsKobo = 0;
  let recordedRefundReversalsKobo = 0;
  const feeBuckets = new Map<string, { platformFeesKobo: number; gatewayFeesKobo: number }>();

  for (const txDoc of params.ledgerTransactions) {
    const tx = txDoc.data as Partial<LedgerTransactionRecord>;
    const entries = readLedgerEntries(txDoc.data);
    let txPlatformFee = 0;
    let txGatewayFee = 0;

    for (const line of entries) {
      const amt = Math.trunc(line.amountKobo);
      const creditDelta = line.direction === 'credit' ? amt : -amt;
      const debitDelta = line.direction === 'debit' ? amt : -amt;

      switch (line.accountCode) {
        case 'customer_clearing':
          recordedGrossVolumeKobo += debitDelta;
          break;
        case 'platform_fee_revenue':
          recordedPlatformFeesKobo += creditDelta;
          txPlatformFee += creditDelta;
          break;
        case 'payment_processing_fee':
          recordedGatewayFeesKobo += creditDelta;
          txGatewayFee += creditDelta;
          break;
        case 'supplier_payable':
          recordedSupplierCostsKobo += creditDelta;
          break;
        case 'reseller_available_balance':
          recordedResellerAvailableKobo += creditDelta;
          break;
        case 'reseller_pending_earnings':
          recordedResellerPendingKobo += creditDelta;
          break;
        case 'reseller_payout_settled':
          recordedResellerSettledPayoutsKobo += creditDelta;
          break;
        case 'refund_contra_revenue':
          recordedRefundReversalsKobo += creditDelta;
          break;
        default:
          break;
      }
    }

    if (tx.category === 'settlement_release') {
      for (const line of entries) {
        if (line.accountCode === 'reseller_available_balance') {
          recordedResellerEarningsKobo +=
            line.direction === 'credit' ? line.amountKobo : -line.amountKobo;
        }
      }
    } else if (tx.category === 'refund_reversal') {
      for (const line of entries) {
        if (line.accountCode === 'reseller_available_balance' && line.direction === 'debit') {
          recordedResellerEarningsKobo -= line.amountKobo;
        }
      }
    }

    if (txPlatformFee !== 0 || txGatewayFee !== 0) {
      const day = toIsoDateKey(tx.occurredAt || txDoc.data.createdAt);
      if (day) {
        const prev = feeBuckets.get(day) ?? { platformFeesKobo: 0, gatewayFeesKobo: 0 };
        prev.platformFeesKobo += txPlatformFee;
        prev.gatewayFeesKobo += txGatewayFee;
        feeBuckets.set(day, prev);
      }
    }
  }

  // Separate sandbox subscription payment totals (never mixed with marketplace order ledger fees).
  let sandboxSubscriptionRevenueKobo = 0;
  let sandboxSubscriptionPaymentCount = 0;
  for (const pay of params.subscriptionPayments) {
    if (asString(pay.data.status) === 'successful') {
      sandboxSubscriptionPaymentCount += 1;
      sandboxSubscriptionRevenueKobo += Math.max(0, Math.trunc(asNumber(pay.data.amountKobo)));
    }
  }

  // Operational: Refunds, Withdrawals, Suppliers, Products
  let pendingRefundsCount = 0;
  let pendingRefundsKobo = 0;
  for (const ref of params.refunds) {
    if (asString(ref.data.refundStatus) === 'requested') {
      pendingRefundsCount += 1;
      pendingRefundsKobo += Math.max(
        0,
        Math.trunc(asNumber(ref.data.refundAmountKobo || ref.data.amountKobo || ref.data.totalAmountKobo)),
      );
    }
  }

  let pendingWithdrawals = 0;
  let activeWithdrawals = 0;
  let pendingWithdrawalsKobo = 0;
  for (const wd of params.withdrawals) {
    const status = asString(wd.data.status);
    if (status === 'requested' || status === 'pending_review') {
      pendingWithdrawals += 1;
    }
    if (
      status === 'requested' ||
      status === 'pending_review' ||
      status === 'approved' ||
      status === 'processing'
    ) {
      activeWithdrawals += 1;
      pendingWithdrawalsKobo += Math.max(
        0,
        Math.trunc(asNumber(wd.data.grossAmountKobo || wd.data.amountKobo)),
      );
    }
  }

  const pendingSupplierApprovals = params.suppliers.filter(
    (s) => asString(s.data.approvalStatus) === 'pending_review',
  ).length;
  const pendingProductApprovals = params.products.filter(
    (p) => asString(p.data.status) === 'pending_approval',
  ).length;

  // Build 4 real chart datasets (strictly derived from recorded docs; empty arrays when none exist).
  const userRegistrationTrend: AdminTimeSeriesPoint[] = Array.from(userRegBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, count]) => ({
      date,
      label: formatShortDateLabel(date),
      count,
    }));

  const orderActivityTrend: AdminOrderTrendPoint[] = Array.from(orderBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, bucket]) => ({
      date,
      label: formatShortDateLabel(date),
      orders: bucket.orders,
      volumeKobo: bucket.volumeKobo,
    }));

  const subscriptionDistribution: AdminDistributionPoint[] =
    params.subscriptions.length === 0
      ? []
      : [
          { key: 'starter_active', name: 'Starter Active', count: starterSubscribers, fill: '#0D0F12' },
          { key: 'pro_active', name: 'Pro Active', count: proSubscribers, fill: '#FDE047' },
          { key: 'expired', name: 'Expired', count: expiredSubs, fill: '#9CA3AF' },
          { key: 'cancelled', name: 'Cancelled', count: cancelledSubs, fill: '#DC2626' },
          { key: 'pending_inactive', name: 'Pending / Inactive', count: otherSubs, fill: '#D1D5DB' },
        ].filter((pt) => pt.count > 0);

  const platformFeeTrend: AdminPlatformFeeTrendPoint[] = Array.from(feeBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, bucket]) => ({
      date,
      label: formatShortDateLabel(date),
      platformFeesKobo: bucket.platformFeesKobo,
      gatewayFeesKobo: bucket.gatewayFeesKobo,
    }));

  // Recent admin activity from real audit logs
  const recentActivity = params.auditLogs
    .map(sanitizeAdminActivityLog)
    .sort((a, b) => sortByTimestampDesc(a.createdAt, b.createdAt))
    .slice(0, 12);

  return {
    environment: 'sandbox',
    generatedAt: new Date(nowMs).toISOString(),
    platform: {
      totalUsers,
      totalResellers,
      totalStores,
      activeSubscriptions,
      starterSubscribers,
      proSubscribers,
      totalOrders,
      successfulOrders,
      failedOrders,
      pendingOrders,
    },
    financial: {
      platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
      hasLedgerData: params.ledgerTransactions.length > 0,
      ledgerTransactionCount: params.ledgerTransactions.length,
      recordedGrossVolumeKobo,
      recordedPlatformFeesKobo,
      recordedGatewayFeesKobo,
      recordedSupplierCostsKobo,
      recordedResellerEarningsKobo,
      recordedResellerAvailableKobo,
      recordedResellerPendingKobo,
      recordedResellerSettledPayoutsKobo,
      recordedRefundReversalsKobo,
      actualCollectedRevenueKobo: recordedPlatformFeesKobo,
      sandboxSubscriptionRevenueKobo,
      sandboxSubscriptionPaymentCount,
      pendingRefundsCount,
      pendingRefundsKobo,
      pendingWithdrawalsCount: activeWithdrawals,
      pendingWithdrawalsKobo,
    },
    operational: {
      pendingSupplierApprovals,
      pendingProductApprovals,
      pendingRefunds: pendingRefundsCount,
      pendingWithdrawals,
      activeWithdrawals,
      failedOrdersRequiringAttention: failedOrders,
    },
    charts: {
      userRegistrationTrend,
      orderActivityTrend,
      subscriptionDistribution,
      platformFeeTrend,
    },
    recentActivity,
    meta: {
      scanCapPerCollection: params.scanCapPerCollection,
      truncatedCollections: params.truncatedCollections,
      basisNote:
        'Financial metrics are summed strictly from posted ledgerTransactions (net of refund reversals). Sandbox subscription payments are reported separately. Zero live charges have occurred.',
    },
  };
}

export const ADMIN_PRICING_REFERENCE = {
  starterMonthlyKobo: 500000,
  starterIntroMonthlyKobo: 425000,
  proMonthlyKobo: 1800000,
  proIntroMonthlyKobo: 1530000,
  introPromoCode: INTRO_MONTHLY_PROMO_CODE,
  introDiscountPercent: INTRO_MONTHLY_DISCOUNT_PERCENT,
} as const;
