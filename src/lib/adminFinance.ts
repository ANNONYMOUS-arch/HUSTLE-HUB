import { DEFAULT_PLATFORM_FEE_BPS } from './catalog.ts';
import type { AdminRawDoc } from './adminAnalytics.ts';
import {
  computeWalletSummaryFromLedger,
  reconcileResellerLedger,
  type LedgerEntryLine,
  type LedgerTransactionCategory,
  type LedgerTransactionRecord,
  type ResellerLedgerReconciliationReport,
  type ResellerWalletSummaryKobo,
} from './ledger.ts';
import type { OrderRecord } from './orders.ts';
import type { WithdrawalStatus } from './withdrawals.ts';

export type FinanceSourceType =
  | 'order'
  | 'subscription_payment'
  | 'refund'
  | 'withdrawal'
  | 'ledger_entry';

export interface AdminFinanceUnavailableMetric {
  key: string;
  label: string;
  reason: string;
}

export interface AdminFinanceTimeSeriesPoint {
  date: string;
  label: string;
  orderVolumeKobo: number;
  subscriptionRevenueKobo: number;
  platformFeesKobo: number;
  gatewayFeesKobo: number;
  completedWithdrawalsKobo: number;
}

export interface AdminFinanceStatusBreakdownPoint {
  key: string;
  label: string;
  count: number;
  amountKobo: number;
  fill: string;
}

export interface AdminFinanceActivityRow {
  id: string;
  sourceType: FinanceSourceType;
  reference: string;
  typeLabel: string;
  actorLabel: string;
  amountKobo: number;
  currency: 'NGN';
  status: string;
  occurredAt: string;
}

export interface AdminFinanceOverviewResponse {
  environment: 'sandbox';
  livePaymentsEnabled: false;
  currency: 'NGN';
  platformFeeRateBps: number;
  generatedAt: string;
  dateFilter: {
    from: string | null;
    to: string | null;
  };
  metrics: {
    // Marketplace transaction volume (NOT platform revenue)
    recordedOrderPaymentVolumeKobo: number;
    recordedOrderCount: number;
    pendingOrdersCount: number;
    pendingOrdersVolumeKobo: number;
    failedOrdersCount: number;
    failedOrdersVolumeKobo: number;
    refundedOrdersCount: number;
    recordedRefundReversalsKobo: number;

    // Platform revenue (HUSTLE HUB revenue, strictly separated from gross volume & reseller earnings)
    subscriptionRevenueKobo: number;
    subscriptionSuccessfulCount: number;
    subscriptionPendingCount: number;
    subscriptionPendingKobo: number;
    subscriptionFailedCount: number;
    subscriptionFailedKobo: number;
    subscriptionExpiredCount: number;
    subscriptionExpiredKobo: number;
    subscriptionRefundedCount: number;
    recordedPlatformFeesKobo: number;
    combinedPlatformRevenueKobo: number;

    // Fees & liabilities
    recordedGatewayFeesKobo: number;
    gatewayFeesAreEstimated: true;
    recordedSupplierCostsKobo: number;
    recordedResellerEarningsKobo: number;
    recordedResellerAvailableKobo: number;
    recordedResellerPendingKobo: number;
    recordedResellerReservedKobo: number;

    // Withdrawals
    pendingWithdrawalsCount: number;
    pendingWithdrawalsKobo: number;
    completedWithdrawalsCount: number;
    completedWithdrawalsKobo: number;
    failedOrRejectedWithdrawalsCount: number;
  };
  charts: {
    dailyFinancialTrend: AdminFinanceTimeSeriesPoint[];
    paymentStatusBreakdown: AdminFinanceStatusBreakdownPoint[];
    withdrawalStatusBreakdown: AdminFinanceStatusBreakdownPoint[];
  };
  recentActivity: AdminFinanceActivityRow[];
  unavailableMetrics: AdminFinanceUnavailableMetric[];
  meta: {
    scanCapPerCollection: number;
    truncated: boolean;
    truncatedSources: string[];
    basisNote: string;
    hasLedgerData: boolean;
  };
}

export interface AdminFinanceTransactionRow {
  id: string;
  sourceType: FinanceSourceType;
  reference: string;
  transactionType: string;
  userId: string;
  userDisplayName: string;
  userEmail: string;
  amountKobo: number;
  currency: 'NGN';
  status: string;
  paymentProvider: string;
  occurredAt: string;
  recordedPlatformFeeKobo: number | null;
  recordedGatewayFeeKobo: number | null;
  gatewayFeeEstimated: boolean | null;
  feeSnapshotMode: 'option_a_split' | 'legacy_single_fee' | 'ledger_posted' | 'not_applicable';
  orderId: string;
  withdrawalId: string;
  liveChargeExecuted: boolean;
}

export interface AdminFinanceTransactionsListResponse {
  items: AdminFinanceTransactionRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  scanCapPerCollection: number;
  environment: 'sandbox';
  readOnly: true;
}

export interface AdminFinanceTransactionDetailResponse {
  environment: 'sandbox';
  readOnly: true;
  transaction: AdminFinanceTransactionRow;
  rawSummary: Record<string, string | number | boolean | null>;
  feeSnapshotNote: string;
  linkedLedgerTransactions: Array<{
    transactionId: string;
    category: LedgerTransactionCategory | string;
    description: string;
    totalDebitKobo: number;
    totalCreditKobo: number;
    occurredAt: string;
    entries: LedgerEntryLine[];
  }>;
  linkedRecords: Array<{
    sourceType: FinanceSourceType;
    id: string;
    reference: string;
    status: string;
    amountKobo: number;
    occurredAt: string;
  }>;
}

export interface AdminWalletRow {
  resellerId: string;
  ownerName: string;
  ownerEmail: string;
  storeName: string;
  walletType: 'reseller_ledger_derived';
  currency: 'NGN';
  availableBalanceKobo: number;
  pendingEarningsKobo: number;
  reservedForWithdrawalKobo: number;
  totalCompletedEarningsKobo: number;
  totalWithdrawalsKobo: number;
  walletStatus: 'derived_active' | 'negative_deficit' | 'no_ledger_activity';
  ledgerTransactionCount: number;
  reconciliationErrorCount: number;
  reconciliationWarningCount: number;
  lastActivityAt: string;
}

export interface AdminWalletsListResponse {
  items: AdminWalletRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  scanCapPerCollection: number;
  environment: 'sandbox';
  readOnly: true;
  dataModelNote: string;
}

export interface AdminWalletDetailResponse {
  environment: 'sandbox';
  readOnly: true;
  wallet: AdminWalletRow;
  summary: ResellerWalletSummaryKobo;
  reconciliation: ResellerLedgerReconciliationReport;
  ledgerTransactions: Array<{
    transactionId: string;
    category: string;
    description: string;
    orderId: string;
    withdrawalId: string;
    totalDebitKobo: number;
    totalCreditKobo: number;
    occurredAt: string;
    entries: LedgerEntryLine[];
  }>;
  withdrawals: AdminWithdrawalRow[];
  truncatedSources: string[];
  dataModelNote: string;
}

export interface AdminWithdrawalRow {
  withdrawalId: string;
  resellerId: string;
  resellerName: string;
  resellerEmail: string;
  bankName: string;
  bankCode: string;
  maskedAccountHolderName: string;
  maskedAccountNumber: string;
  grossAmountKobo: number;
  feeKobo: number;
  netPayoutKobo: number;
  currency: 'NGN';
  status: WithdrawalStatus | string;
  requestedAt: string;
  processingDate: string | null;
  lastUpdatedAt: string;
  reservationTransactionId: string;
  releaseTransactionId: string;
  completionTransactionId: string;
  livePayoutExecuted: false;
}

export interface AdminWithdrawalsListResponse {
  items: AdminWithdrawalRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  scanCapPerCollection: number;
  environment: 'sandbox';
  readOnly: true;
  processingDateNote: string;
}

export interface AdminWithdrawalDetailResponse {
  environment: 'sandbox';
  readOnly: true;
  withdrawal: AdminWithdrawalRow & {
    bankAccountId: string;
    reviewedByAdminUid: string;
    rejectionReason: string;
    adminNote: string;
  };
  linkedBankAccount: {
    accountId: string;
    bankName: string;
    bankCode: string;
    maskedAccountHolderName: string;
    maskedAccountNumber: string;
    last4: string;
    verificationStatus: string;
    isDefault: boolean;
  } | null;
  linkedLedgerTransactions: Array<{
    transactionId: string;
    category: string;
    description: string;
    totalDebitKobo: number;
    totalCreditKobo: number;
    occurredAt: string;
    entries: LedgerEntryLine[];
  }>;
  processingDateNote: string;
  maskingNote: string;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asInt(value: unknown, fallback = 0): number {
  return Math.trunc(asNumber(value, fallback));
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

function isWithinDateRange(
  isoString: string,
  fromMs: number | null,
  toMsInclusive: number | null,
): boolean {
  if (fromMs === null && toMsInclusive === null) return true;
  if (!isoString) return false;
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return false;
  if (fromMs !== null && ms < fromMs) return false;
  if (toMsInclusive !== null && ms > toMsInclusive) return false;
  return true;
}

export function sortIsoDesc(a: string, b: string): number {
  const ta = a ? Date.parse(a) : 0;
  const tb = b ? Date.parse(b) : 0;
  const safeA = Number.isFinite(ta) ? ta : 0;
  const safeB = Number.isFinite(tb) ? tb : 0;
  return safeB - safeA;
}

/**
 * Strictly masks payout account numbers to reveal at most the final 4 digits,
 * even if an unmasked digit string were ever present in historical data.
 */
export function maskPayoutAccountNumber(raw: unknown): string {
  const str = asString(raw).trim();
  if (!str) return '••••';
  const digitsOrStars = str.replace(/\s+/g, '');
  const tail = digitsOrStars.replace(/[^0-9]/g, '').slice(-4);
  if (tail.length === 0) return '••••';
  return `••••••${tail}`;
}

/**
 * Masks account holder names so sensitive payout identity details are minimized
 * in Super Admin read-only views (e.g. "Amina Bello" -> "A*** B***").
 */
export function maskAccountHolderName(raw: unknown): string {
  const str = asString(raw).trim();
  if (!str) return '—';
  const parts = str.split(/\s+/).filter(Boolean);
  return parts
    .map((part) => {
      if (part.length <= 1) return '*';
      return `${part[0]}***`;
    })
    .join(' ');
}

export function parseLedgerEntries(raw: Record<string, unknown>): LedgerEntryLine[] {
  if (!Array.isArray(raw.entries)) return [];
  const lines: LedgerEntryLine[] = [];
  for (const item of raw.entries) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const amountKobo = asNumber(entry.amountKobo, 0);
    const direction =
      entry.direction === 'debit' ? 'debit' : entry.direction === 'credit' ? 'credit' : null;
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

export function toLedgerTransactionRecord(doc: AdminRawDoc): LedgerTransactionRecord {
  const d = doc.data;
  const entries = parseLedgerEntries(d);
  return {
    transactionId: asString(d.transactionId, doc.id),
    resellerId: asString(d.resellerId),
    actorUid: asString(d.actorUid),
    category: asString(d.category, 'adjustment') as LedgerTransactionCategory,
    description: asString(d.description),
    orderId: asString(d.orderId),
    withdrawalId: asString(d.withdrawalId),
    reversalOfTransactionId: asString(d.reversalOfTransactionId),
    idempotencyKey: asString(d.idempotencyKey),
    currency: 'NGN',
    environment: 'sandbox',
    posted: true,
    immutable: true,
    totalDebitKobo: asInt(d.totalDebitKobo),
    totalCreditKobo: asInt(d.totalCreditKobo),
    entries,
    monthKey: asString(d.monthKey),
    occurredAt: asString(d.occurredAt || d.createdAt),
    createdAt: asString(d.createdAt),
    updatedAt: asString(d.updatedAt),
  };
}

export function sanitizeAdminWithdrawalRow(
  doc: AdminRawDoc,
  userMap: Map<string, { fullName: string; email: string }>,
): AdminWithdrawalRow {
  const d = doc.data;
  const resellerId = asString(d.resellerId);
  const user = userMap.get(resellerId);
  const status = asString(d.status, 'pending_review');
  const requestedAt = asString(d.requestedAt || d.createdAt);
  const lastUpdatedAt = asString(d.updatedAt || requestedAt);

  // `withdrawals` schema does not store a dedicated `processedAt` field.
  // Surface `null` rather than mislabelling `updatedAt` as the payout processing date.
  const processingDate = null;

  return {
    withdrawalId: asString(d.withdrawalId, doc.id),
    resellerId,
    resellerName: user?.fullName ?? '',
    resellerEmail: user?.email ?? '',
    bankName: asString(d.bankName, '—'),
    bankCode: asString(d.bankCode),
    maskedAccountHolderName: maskAccountHolderName(d.accountHolderName),
    maskedAccountNumber: maskPayoutAccountNumber(d.maskedAccountNumber),
    grossAmountKobo: Math.max(0, asInt(d.grossAmountKobo)),
    feeKobo: Math.max(0, asInt(d.feeKobo)),
    netPayoutKobo: Math.max(0, asInt(d.netPayoutKobo)),
    currency: 'NGN',
    status,
    requestedAt,
    processingDate,
    lastUpdatedAt,
    reservationTransactionId: asString(d.reservationTransactionId),
    releaseTransactionId: asString(d.releaseTransactionId),
    completionTransactionId: asString(d.completionTransactionId),
    livePayoutExecuted: false,
  };
}

export function computeAdminFinanceOverview(params: {
  orders: AdminRawDoc[];
  subscriptionPayments: AdminRawDoc[];
  ledgerTransactions: AdminRawDoc[];
  withdrawals: AdminRawDoc[];
  refunds: AdminRawDoc[];
  userMap: Map<string, { fullName: string; email: string }>;
  from?: string | null;
  to?: string | null;
  fromMs?: number | null;
  toMsInclusive?: number | null;
  scanCapPerCollection: number;
  truncatedSources: string[];
  nowMs?: number;
}): AdminFinanceOverviewResponse {
  const fromMs = params.fromMs ?? null;
  const toMsInclusive = params.toMsInclusive ?? null;
  const nowMs = params.nowMs ?? Date.now();

  const dailyBuckets = new Map<
    string,
    {
      orderVolumeKobo: number;
      subscriptionRevenueKobo: number;
      platformFeesKobo: number;
      gatewayFeesKobo: number;
      completedWithdrawalsKobo: number;
    }
  >();

  const ensureBucket = (day: string) => {
    const existing = dailyBuckets.get(day) ?? {
      orderVolumeKobo: 0,
      subscriptionRevenueKobo: 0,
      platformFeesKobo: 0,
      gatewayFeesKobo: 0,
      completedWithdrawalsKobo: 0,
    };
    dailyBuckets.set(day, existing);
    return existing;
  };

  // 1. Strictly compute posted ledger metrics (platform revenue, gross order clearing, fees, reseller earnings)
  let recordedOrderPaymentVolumeKobo = 0;
  let recordedPlatformFeesKobo = 0;
  let recordedGatewayFeesKobo = 0;
  let recordedSupplierCostsKobo = 0;
  let recordedResellerEarningsKobo = 0;
  let recordedResellerAvailableKobo = 0;
  let recordedResellerPendingKobo = 0;
  let recordedResellerReservedKobo = 0;
  let recordedRefundReversalsKobo = 0;
  const settledOrderIdsFromLedger = new Set<string>();

  for (const txDoc of params.ledgerTransactions) {
    const occurredAt = asString(txDoc.data.occurredAt || txDoc.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;

    const category = asString(txDoc.data.category);
    const orderId = asString(txDoc.data.orderId);
    const entries = parseLedgerEntries(txDoc.data);
    const day = toIsoDateKey(occurredAt);
    let txOrderClearing = 0;
    let txPlatformFee = 0;
    let txGatewayFee = 0;

    for (const line of entries) {
      const amt = Math.trunc(line.amountKobo);
      const creditDelta = line.direction === 'credit' ? amt : -amt;
      const debitDelta = line.direction === 'debit' ? amt : -amt;

      switch (line.accountCode) {
        case 'customer_clearing':
          recordedOrderPaymentVolumeKobo += debitDelta;
          txOrderClearing += debitDelta;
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
        case 'reseller_withdrawal_reserved':
          recordedResellerReservedKobo += creditDelta;
          break;
        case 'refund_contra_revenue':
          recordedRefundReversalsKobo += creditDelta;
          break;
        default:
          break;
      }
    }

    if (category === 'customer_payment' && orderId) {
      settledOrderIdsFromLedger.add(orderId);
    }

    if (category === 'settlement_release') {
      for (const line of entries) {
        if (line.accountCode === 'reseller_available_balance') {
          recordedResellerEarningsKobo +=
            line.direction === 'credit' ? line.amountKobo : -line.amountKobo;
        }
      }
    } else if (category === 'refund_reversal') {
      for (const line of entries) {
        if (line.accountCode === 'reseller_available_balance' && line.direction === 'debit') {
          recordedResellerEarningsKobo -= line.amountKobo;
        }
      }
    }

    if (day && (txOrderClearing !== 0 || txPlatformFee !== 0 || txGatewayFee !== 0)) {
      const bucket = ensureBucket(day);
      bucket.orderVolumeKobo += txOrderClearing;
      bucket.platformFeesKobo += txPlatformFee;
      bucket.gatewayFeesKobo += txGatewayFee;
    }
  }

  // 2. Orders status counts (pending, failed, refunded — never added to revenue!)
  let pendingOrdersCount = 0;
  let pendingOrdersVolumeKobo = 0;
  let failedOrdersCount = 0;
  let failedOrdersVolumeKobo = 0;
  let refundedOrdersCount = 0;

  for (const orderDoc of params.orders) {
    const occurredAt = asString(orderDoc.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;

    const orderStatus = asString(orderDoc.data.orderStatus);
    const paymentStatus = asString(orderDoc.data.paymentStatus);
    const total = Math.max(0, asInt(orderDoc.data.totalAmountKobo));

    if (orderStatus === 'refunded' || paymentStatus === 'refunded') {
      refundedOrdersCount += 1;
    } else if (orderStatus === 'failed' || paymentStatus === 'failed') {
      failedOrdersCount += 1;
      failedOrdersVolumeKobo += total;
    } else if (orderStatus === 'pending_payment' || paymentStatus === 'pending') {
      pendingOrdersCount += 1;
      pendingOrdersVolumeKobo += total;
    }
  }

  // 3. Subscription payments (strictly separated from marketplace volume & pending never counted as revenue)
  let subscriptionRevenueKobo = 0;
  let subscriptionSuccessfulCount = 0;
  let subscriptionPendingCount = 0;
  let subscriptionPendingKobo = 0;
  let subscriptionFailedCount = 0;
  let subscriptionFailedKobo = 0;
  let subscriptionExpiredCount = 0;
  let subscriptionExpiredKobo = 0;
  let subscriptionRefundedCount = 0;

  for (const payDoc of params.subscriptionPayments) {
    const occurredAt = asString(payDoc.data.verifiedAt || payDoc.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;

    const status = asString(payDoc.data.status, 'pending');
    const amountKobo = Math.max(0, asInt(payDoc.data.amountKobo));

    if (status === 'successful') {
      subscriptionSuccessfulCount += 1;
      subscriptionRevenueKobo += amountKobo;
      const day = toIsoDateKey(occurredAt);
      if (day) {
        ensureBucket(day).subscriptionRevenueKobo += amountKobo;
      }
    } else if (status === 'pending') {
      subscriptionPendingCount += 1;
      subscriptionPendingKobo += amountKobo;
    } else if (status === 'failed') {
      subscriptionFailedCount += 1;
      subscriptionFailedKobo += amountKobo;
    } else if (status === 'expired') {
      subscriptionExpiredCount += 1;
      subscriptionExpiredKobo += amountKobo;
    } else if (status === 'refunded') {
      subscriptionRefundedCount += 1;
    }
  }

  // 4. Withdrawals breakdown
  let pendingWithdrawalsCount = 0;
  let pendingWithdrawalsKobo = 0;
  let completedWithdrawalsCount = 0;
  let completedWithdrawalsKobo = 0;
  let failedOrRejectedWithdrawalsCount = 0;
  let failedOrRejectedWithdrawalsKobo = 0;
  let cancelledWithdrawalsCount = 0;
  let cancelledWithdrawalsKobo = 0;

  for (const wdDoc of params.withdrawals) {
    const occurredAt = asString(wdDoc.data.requestedAt || wdDoc.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;

    const status = asString(wdDoc.data.status);
    const gross = Math.max(0, asInt(wdDoc.data.grossAmountKobo));

    if (
      status === 'requested' ||
      status === 'pending_review' ||
      status === 'approved' ||
      status === 'processing'
    ) {
      pendingWithdrawalsCount += 1;
      pendingWithdrawalsKobo += gross;
    } else if (status === 'completed') {
      completedWithdrawalsCount += 1;
      completedWithdrawalsKobo += gross;
      const day = toIsoDateKey(wdDoc.data.updatedAt || occurredAt);
      if (day) {
        ensureBucket(day).completedWithdrawalsKobo += gross;
      }
    } else if (status === 'failed' || status === 'rejected') {
      failedOrRejectedWithdrawalsCount += 1;
      failedOrRejectedWithdrawalsKobo += gross;
    } else if (status === 'cancelled') {
      cancelledWithdrawalsCount += 1;
      cancelledWithdrawalsKobo += gross;
    }
  }

  // 5. Recent unified financial activity (strictly de-duplicated by business record)
  const activityRows: AdminFinanceActivityRow[] = [];
  for (const o of params.orders) {
    const occurredAt = asString(o.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;
    const uid = asString(o.data.resellerId);
    const user = params.userMap.get(uid);
    activityRows.push({
      id: o.id,
      sourceType: 'order',
      reference: asString(o.data.orderId, o.id),
      typeLabel: 'Order Payment',
      actorLabel: user?.fullName || asString(o.data.storeName) || uid || '—',
      amountKobo: Math.max(0, asInt(o.data.totalAmountKobo)),
      currency: 'NGN',
      status: asString(o.data.orderStatus || o.data.paymentStatus),
      occurredAt,
    });
  }
  for (const p of params.subscriptionPayments) {
    const occurredAt = asString(p.data.verifiedAt || p.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;
    const uid = asString(p.data.uid);
    const user = params.userMap.get(uid);
    activityRows.push({
      id: p.id,
      sourceType: 'subscription_payment',
      reference: asString(p.data.reference, p.id),
      typeLabel: 'Subscription Payment',
      actorLabel: user?.fullName || user?.email || uid || '—',
      amountKobo: Math.max(0, asInt(p.data.amountKobo)),
      currency: 'NGN',
      status: asString(p.data.status, 'pending'),
      occurredAt,
    });
  }
  for (const w of params.withdrawals) {
    const occurredAt = asString(w.data.requestedAt || w.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;
    const uid = asString(w.data.resellerId);
    const user = params.userMap.get(uid);
    activityRows.push({
      id: w.id,
      sourceType: 'withdrawal',
      reference: asString(w.data.withdrawalId, w.id),
      typeLabel: 'Withdrawal Request',
      actorLabel: user?.fullName || user?.email || uid || '—',
      amountKobo: Math.max(0, asInt(w.data.grossAmountKobo)),
      currency: 'NGN',
      status: asString(w.data.status, 'pending_review'),
      occurredAt,
    });
  }
  for (const r of params.refunds) {
    const occurredAt = asString(r.data.createdAt);
    if (!isWithinDateRange(occurredAt, fromMs, toMsInclusive)) continue;
    const uid = asString(r.data.resellerId);
    const user = params.userMap.get(uid);
    activityRows.push({
      id: r.id,
      sourceType: 'refund',
      reference: asString(r.data.refundId, r.id),
      typeLabel: 'Refund Request',
      actorLabel: user?.fullName || user?.email || uid || '—',
      amountKobo: Math.max(0, asInt(r.data.refundAmountKobo)),
      currency: 'NGN',
      status: asString(r.data.refundStatus, 'requested'),
      occurredAt,
    });
  }

  activityRows.sort((a, b) => sortIsoDesc(a.occurredAt, b.occurredAt));

  const dailyFinancialTrend: AdminFinanceTimeSeriesPoint[] = Array.from(dailyBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, b]) => ({
      date,
      label: formatShortDateLabel(date),
      ...b,
    }));

  const paymentStatusBreakdown: AdminFinanceStatusBreakdownPoint[] = [
    {
      key: 'sub_successful',
      label: 'Subs Successful',
      count: subscriptionSuccessfulCount,
      amountKobo: subscriptionRevenueKobo,
      fill: '#0D0F12',
    },
    {
      key: 'sub_pending',
      label: 'Subs Pending',
      count: subscriptionPendingCount,
      amountKobo: subscriptionPendingKobo,
      fill: '#FDE047',
    },
    {
      key: 'sub_failed_expired',
      label: 'Subs Failed / Expired',
      count: subscriptionFailedCount + subscriptionExpiredCount,
      amountKobo: subscriptionFailedKobo + subscriptionExpiredKobo,
      fill: '#DC2626',
    },
    {
      key: 'order_pending',
      label: 'Orders Pending',
      count: pendingOrdersCount,
      amountKobo: pendingOrdersVolumeKobo,
      fill: '#D97706',
    },
    {
      key: 'order_failed',
      label: 'Orders Failed',
      count: failedOrdersCount,
      amountKobo: failedOrdersVolumeKobo,
      fill: '#991B1B',
    },
  ].filter((p) => p.count > 0);

  const withdrawalStatusBreakdown: AdminFinanceStatusBreakdownPoint[] = [
    {
      key: 'active',
      label: 'Pending / In Review',
      count: pendingWithdrawalsCount,
      amountKobo: pendingWithdrawalsKobo,
      fill: '#FDE047',
    },
    {
      key: 'completed',
      label: 'Completed (Sandbox)',
      count: completedWithdrawalsCount,
      amountKobo: completedWithdrawalsKobo,
      fill: '#059669',
    },
    {
      key: 'failed_rejected',
      label: 'Failed / Rejected',
      count: failedOrRejectedWithdrawalsCount,
      amountKobo: failedOrRejectedWithdrawalsKobo,
      fill: '#DC2626',
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      count: cancelledWithdrawalsCount,
      amountKobo: cancelledWithdrawalsKobo,
      fill: '#9CA3AF',
    },
  ].filter((p) => p.count > 0);

  const unavailableMetrics: AdminFinanceUnavailableMetric[] = [
    {
      key: 'live_settled_gateway_fees',
      label: 'Actual settled gateway fees',
      reason:
        'Paystack live settlement webhooks are not connected in sandbox mode. Recorded gateway fee allocations reflect estimated Paystack Nigeria pricing (1.5% + ₦100 waived below ₦2,500, capped at ₦2,000).',
    },
    {
      key: 'withdrawal_processing_timestamp',
      label: 'Withdrawal processing date',
      reason:
        'The withdrawals Firestore schema does not store a dedicated processedAt timestamp. Only requestedAt and updatedAt exist.',
    },
    {
      key: 'live_cash_bank_balance',
      label: 'Actual settlement bank balance',
      reason:
        'No live bank or Paystack balance API is connected. All balances represent immutable sandbox ledger entries.',
    },
  ];

  const truncated = params.truncatedSources.length > 0;
  return {
    environment: 'sandbox',
    livePaymentsEnabled: false,
    currency: 'NGN',
    platformFeeRateBps: DEFAULT_PLATFORM_FEE_BPS,
    generatedAt: new Date(nowMs).toISOString(),
    dateFilter: {
      from: params.from ?? null,
      to: params.to ?? null,
    },
    metrics: {
      recordedOrderPaymentVolumeKobo,
      recordedOrderCount: settledOrderIdsFromLedger.size,
      pendingOrdersCount,
      pendingOrdersVolumeKobo,
      failedOrdersCount,
      failedOrdersVolumeKobo,
      refundedOrdersCount,
      recordedRefundReversalsKobo,

      subscriptionRevenueKobo,
      subscriptionSuccessfulCount,
      subscriptionPendingCount,
      subscriptionPendingKobo,
      subscriptionFailedCount,
      subscriptionFailedKobo,
      subscriptionExpiredCount,
      subscriptionExpiredKobo,
      subscriptionRefundedCount,
      recordedPlatformFeesKobo,
      combinedPlatformRevenueKobo: subscriptionRevenueKobo + recordedPlatformFeesKobo,

      recordedGatewayFeesKobo,
      gatewayFeesAreEstimated: true,
      recordedSupplierCostsKobo,
      recordedResellerEarningsKobo,
      recordedResellerAvailableKobo,
      recordedResellerPendingKobo,
      recordedResellerReservedKobo,

      pendingWithdrawalsCount,
      pendingWithdrawalsKobo,
      completedWithdrawalsCount,
      completedWithdrawalsKobo,
      failedOrRejectedWithdrawalsCount,
    },
    charts: {
      dailyFinancialTrend,
      paymentStatusBreakdown,
      withdrawalStatusBreakdown,
    },
    recentActivity: activityRows.slice(0, 15),
    unavailableMetrics,
    meta: {
      scanCapPerCollection: params.scanCapPerCollection,
      truncated,
      truncatedSources: params.truncatedSources,
      basisNote:
        'Platform revenue equals successful sandbox subscriptionPayments plus net posted platform_fee_revenue from ledgerTransactions. Gross order payment volume and reseller earnings are strictly separated. Pending, failed, and expired payments are excluded from revenue.',
      hasLedgerData: params.ledgerTransactions.length > 0,
    },
  };
}

export function buildAdminFinanceTransactionRows(params: {
  orders: AdminRawDoc[];
  subscriptionPayments: AdminRawDoc[];
  refunds: AdminRawDoc[];
  withdrawals: AdminRawDoc[];
  ledgerTransactions: AdminRawDoc[];
  userMap: Map<string, { fullName: string; email: string }>;
  sourceFilter?: 'all' | FinanceSourceType;
}): AdminFinanceTransactionRow[] {
  const sourceFilter = params.sourceFilter ?? 'all';
  const rows: AdminFinanceTransactionRow[] = [];

  if (sourceFilter === 'all' || sourceFilter === 'order') {
    for (const doc of params.orders) {
      const d = doc.data;
      const resellerId = asString(d.resellerId);
      const user = params.userMap.get(resellerId);
      const hasOptionASplit =
        typeof d.platformFeeKobo === 'number' && typeof d.gatewayFeeKobo === 'number';
      const legacySingleFee = hasOptionASplit ? null : asInt(d.feeKobo, 0);

      rows.push({
        id: doc.id,
        sourceType: 'order',
        reference: asString(d.paymentReference) || asString(d.orderId, doc.id),
        transactionType: 'order_payment',
        userId: resellerId,
        userDisplayName: user?.fullName || asString(d.storeName) || resellerId,
        userEmail: user?.email ?? '',
        amountKobo: Math.max(0, asInt(d.totalAmountKobo)),
        currency: 'NGN',
        status: asString(d.paymentStatus || d.orderStatus, 'pending'),
        paymentProvider: asString(d.paymentReference).startsWith('HH-') ? 'paystack_sandbox' : 'sandbox',
        occurredAt: asString(d.createdAt),
        // Strictly read stored snapshots without recalculating legacy transactions
        recordedPlatformFeeKobo: hasOptionASplit ? Math.max(0, asInt(d.platformFeeKobo)) : null,
        recordedGatewayFeeKobo: hasOptionASplit ? Math.max(0, asInt(d.gatewayFeeKobo)) : null,
        gatewayFeeEstimated: hasOptionASplit ? d.gatewayFeeEstimated !== false : null,
        feeSnapshotMode: hasOptionASplit
          ? 'option_a_split'
          : legacySingleFee !== null
            ? 'legacy_single_fee'
            : 'not_applicable',
        orderId: asString(d.orderId, doc.id),
        withdrawalId: '',
        liveChargeExecuted: false,
      });
    }
  }

  if (sourceFilter === 'all' || sourceFilter === 'subscription_payment') {
    for (const doc of params.subscriptionPayments) {
      const d = doc.data;
      const uid = asString(d.uid);
      const user = params.userMap.get(uid);
      rows.push({
        id: doc.id,
        sourceType: 'subscription_payment',
        reference: asString(d.reference, doc.id),
        transactionType: `subscription_${asString(d.planId, 'starter')}`,
        userId: uid,
        userDisplayName: user?.fullName || uid,
        userEmail: user?.email ?? '',
        amountKobo: Math.max(0, asInt(d.amountKobo)),
        currency: 'NGN',
        status: asString(d.status, 'pending'),
        paymentProvider: asString(d.provider, 'paystack'),
        occurredAt: asString(d.verifiedAt || d.createdAt),
        recordedPlatformFeeKobo: null,
        recordedGatewayFeeKobo: null,
        gatewayFeeEstimated: null,
        feeSnapshotMode: 'not_applicable',
        orderId: '',
        withdrawalId: '',
        liveChargeExecuted: asBoolean(d.liveChargeExecuted, false),
      });
    }
  }

  if (sourceFilter === 'all' || sourceFilter === 'refund') {
    for (const doc of params.refunds) {
      const d = doc.data;
      const resellerId = asString(d.resellerId);
      const user = params.userMap.get(resellerId);
      rows.push({
        id: doc.id,
        sourceType: 'refund',
        reference: asString(d.refundId, doc.id),
        transactionType: 'refund_request',
        userId: resellerId,
        userDisplayName: user?.fullName || resellerId,
        userEmail: user?.email ?? '',
        amountKobo: Math.max(0, asInt(d.refundAmountKobo)),
        currency: 'NGN',
        status: asString(d.refundStatus, 'requested'),
        paymentProvider: 'sandbox',
        occurredAt: asString(d.createdAt),
        recordedPlatformFeeKobo: null,
        recordedGatewayFeeKobo: null,
        gatewayFeeEstimated: null,
        feeSnapshotMode: 'not_applicable',
        orderId: asString(d.orderId),
        withdrawalId: '',
        liveChargeExecuted: false,
      });
    }
  }

  if (sourceFilter === 'all' || sourceFilter === 'withdrawal') {
    for (const doc of params.withdrawals) {
      const d = doc.data;
      const resellerId = asString(d.resellerId);
      const user = params.userMap.get(resellerId);
      rows.push({
        id: doc.id,
        sourceType: 'withdrawal',
        reference: asString(d.withdrawalId, doc.id),
        transactionType: 'withdrawal_payout',
        userId: resellerId,
        userDisplayName: user?.fullName || resellerId,
        userEmail: user?.email ?? '',
        amountKobo: Math.max(0, asInt(d.grossAmountKobo)),
        currency: 'NGN',
        status: asString(d.status, 'pending_review'),
        paymentProvider: 'sandbox',
        occurredAt: asString(d.requestedAt || d.createdAt),
        recordedPlatformFeeKobo: Math.max(0, asInt(d.feeKobo)),
        recordedGatewayFeeKobo: null,
        gatewayFeeEstimated: null,
        feeSnapshotMode: 'not_applicable',
        orderId: '',
        withdrawalId: asString(d.withdrawalId, doc.id),
        liveChargeExecuted: false,
      });
    }
  }

  // In default 'all' view include only manual `adjustment` ledger entries to prevent double-counting
  // order payments, settlements, refunds, and withdrawals already represented above.
  // When explicitly filtered to `ledger_entry`, expose all raw double-entry transactions.
  if (sourceFilter === 'all' || sourceFilter === 'ledger_entry') {
    for (const doc of params.ledgerTransactions) {
      const d = doc.data;
      const category = asString(d.category);
      if (sourceFilter === 'all' && category !== 'adjustment') continue;
      const resellerId = asString(d.resellerId);
      const user = params.userMap.get(resellerId);
      const entries = parseLedgerEntries(d);
      let platformFee: number | null = null;
      let gatewayFee: number | null = null;
      for (const e of entries) {
        if (e.accountCode === 'platform_fee_revenue') {
          platformFee = (platformFee ?? 0) + (e.direction === 'credit' ? e.amountKobo : -e.amountKobo);
        } else if (e.accountCode === 'payment_processing_fee') {
          gatewayFee = (gatewayFee ?? 0) + (e.direction === 'credit' ? e.amountKobo : -e.amountKobo);
        }
      }
      rows.push({
        id: doc.id,
        sourceType: 'ledger_entry',
        reference: asString(d.transactionId, doc.id),
        transactionType: category || 'ledger_entry',
        userId: resellerId,
        userDisplayName: user?.fullName || resellerId,
        userEmail: user?.email ?? '',
        amountKobo: Math.max(0, asInt(d.totalDebitKobo)),
        currency: 'NGN',
        status: d.posted === false ? 'unposted' : 'posted',
        paymentProvider: 'ledger',
        occurredAt: asString(d.occurredAt || d.createdAt),
        recordedPlatformFeeKobo: platformFee,
        recordedGatewayFeeKobo: gatewayFee,
        gatewayFeeEstimated: gatewayFee !== null ? true : null,
        feeSnapshotMode: 'ledger_posted',
        orderId: asString(d.orderId),
        withdrawalId: asString(d.withdrawalId),
        liveChargeExecuted: false,
      });
    }
  }

  return rows.sort((a, b) => sortIsoDesc(a.occurredAt, b.occurredAt));
}

export function buildAdminWalletRows(params: {
  users: AdminRawDoc[];
  stores: AdminRawDoc[];
  ledgerTransactions: AdminRawDoc[];
  orders: AdminRawDoc[];
  withdrawals: AdminRawDoc[];
}): AdminWalletRow[] {
  const userMap = new Map<string, { fullName: string; email: string; role: string }>();
  for (const u of params.users) {
    const uid = asString(u.data.uid, u.id);
    userMap.set(uid, {
      fullName: asString(u.data.fullName),
      email: asString(u.data.email),
      role: asString(u.data.role, 'reseller'),
    });
  }

  const storeNameMap = new Map<string, string>();
  for (const s of params.stores) {
    const uid = asString(s.data.uid, s.id);
    if (uid) storeNameMap.set(uid, asString(s.data.storeName));
  }

  const ledgerByReseller = new Map<string, LedgerTransactionRecord[]>();
  for (const doc of params.ledgerTransactions) {
    const rec = toLedgerTransactionRecord(doc);
    if (!rec.resellerId) continue;
    const list = ledgerByReseller.get(rec.resellerId) ?? [];
    list.push(rec);
    ledgerByReseller.set(rec.resellerId, list);
  }

  const allOrders = params.orders.map((doc) => ({ orderId: doc.id, ...doc.data }) as OrderRecord);
  const allWithdrawals = params.withdrawals.map((doc) => ({
    withdrawalId: asString(doc.data.withdrawalId, doc.id),
    resellerId: asString(doc.data.resellerId),
    grossAmountKobo: asInt(doc.data.grossAmountKobo),
    feeKobo: asInt(doc.data.feeKobo),
    netPayoutKobo: asInt(doc.data.netPayoutKobo),
    status: asString(doc.data.status),
    reservationTransactionId: asString(doc.data.reservationTransactionId),
    releaseTransactionId: asString(doc.data.releaseTransactionId),
    completionTransactionId: asString(doc.data.completionTransactionId),
  }));

  // Include every reseller with a store, ledger activity, withdrawal, or reseller role
  const candidateIds = new Set<string>();
  for (const rid of ledgerByReseller.keys()) candidateIds.add(rid);
  for (const uid of storeNameMap.keys()) candidateIds.add(uid);
  for (const w of allWithdrawals) {
    if (w.resellerId) candidateIds.add(w.resellerId);
  }
  for (const [uid, info] of userMap.entries()) {
    if (info.role.toLowerCase() === 'reseller') candidateIds.add(uid);
  }

  const rows: AdminWalletRow[] = [];
  for (const resellerId of candidateIds) {
    const txs = ledgerByReseller.get(resellerId) ?? [];
    const user = userMap.get(resellerId);
    const summary = computeWalletSummaryFromLedger(txs);
    const reconciliation = reconcileResellerLedger({
      resellerId,
      orders: allOrders,
      transactions: txs,
      withdrawals: allWithdrawals,
    });
    const lastActivityAt =
      txs.length > 0
        ? txs.reduce((latest, tx) =>
            sortIsoDesc(tx.occurredAt, latest) < 0 ? tx.occurredAt : latest,
          txs[0].occurredAt)
        : '';

    const hasNegativeDeficit =
      reconciliation.rawAccountBalancesKobo.availableBalanceKobo < 0 ||
      reconciliation.rawAccountBalancesKobo.pendingEarningsKobo < 0 ||
      reconciliation.rawAccountBalancesKobo.reservedForWithdrawalKobo < 0;

    rows.push({
      resellerId,
      ownerName: user?.fullName ?? '',
      ownerEmail: user?.email ?? '',
      storeName: storeNameMap.get(resellerId) ?? '',
      walletType: 'reseller_ledger_derived',
      currency: 'NGN',
      availableBalanceKobo: summary.availableBalanceKobo,
      pendingEarningsKobo: summary.pendingEarningsKobo,
      reservedForWithdrawalKobo: summary.reservedForWithdrawalKobo,
      totalCompletedEarningsKobo: summary.totalCompletedEarningsKobo,
      totalWithdrawalsKobo: summary.totalWithdrawalsKobo,
      walletStatus: hasNegativeDeficit
        ? 'negative_deficit'
        : txs.length > 0
          ? 'derived_active'
          : 'no_ledger_activity',
      ledgerTransactionCount: txs.length,
      reconciliationErrorCount: reconciliation.errorCount,
      reconciliationWarningCount: reconciliation.warningCount,
      lastActivityAt,
    });
  }

  return rows.sort((a, b) => {
    if (b.reconciliationErrorCount !== a.reconciliationErrorCount) {
      return b.reconciliationErrorCount - a.reconciliationErrorCount;
    }
    if (b.availableBalanceKobo !== a.availableBalanceKobo) {
      return b.availableBalanceKobo - a.availableBalanceKobo;
    }
    return sortIsoDesc(a.lastActivityAt, b.lastActivityAt);
  });
}
