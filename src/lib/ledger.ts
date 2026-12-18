import { getOrderFeeBreakdownKobo, type OrderRecord } from './orders.ts';

export type LedgerAccountCode =
  | 'customer_clearing'
  | 'supplier_payable'
  | 'platform_fee_revenue'
  | 'payment_processing_fee'
  | 'reseller_pending_earnings'
  | 'reseller_available_balance'
  | 'reseller_withdrawal_reserved'
  | 'reseller_payout_settled'
  | 'refund_contra_revenue'
  | 'ledger_adjustment_pool';

export type LedgerEntryDirection = 'debit' | 'credit';

export type LedgerTransactionCategory =
  | 'customer_payment'
  | 'acquisition_cost'
  | 'platform_fee'
  | 'processing_fee'
  | 'reseller_margin'
  | 'settlement_release'
  | 'refund_reversal'
  | 'adjustment'
  | 'withdrawal_reservation'
  | 'withdrawal_release'
  | 'withdrawal_completion';

export type LedgerFilterCategory =
  | 'all'
  | 'earnings'
  | 'pending'
  | 'refunds'
  | 'withdrawals'
  | 'adjustments';

export interface LedgerEntryLine {
  accountCode: LedgerAccountCode;
  direction: LedgerEntryDirection;
  amountKobo: number;
  memo: string;
}

export interface LedgerTransactionRecord {
  transactionId: string;
  resellerId: string;
  actorUid: string;
  category: LedgerTransactionCategory;
  description: string;
  orderId: string;
  withdrawalId: string;
  reversalOfTransactionId: string;
  idempotencyKey: string;
  currency: 'NGN';
  environment: 'sandbox';
  posted: true;
  immutable: true;
  totalDebitKobo: number;
  totalCreditKobo: number;
  entries: LedgerEntryLine[];
  monthKey: string;
  occurredAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResellerWalletSummaryKobo {
  availableBalanceKobo: number;
  pendingEarningsKobo: number;
  reservedForWithdrawalKobo: number;
  earningsThisMonthKobo: number;
  totalCompletedEarningsKobo: number;
  totalWithdrawalsKobo: number;
  refundAdjustmentsKobo: number;
  adjustmentsNetKobo: number;
  grossSalesKobo: number;
  productCostsKobo: number;
  platformFeesKobo: number;
  paymentFeesKobo: number;
  grossMarginKobo: number;
  settledOrderCount: number;
  pendingSettlementOrderCount: number;
}

export interface MonthlyStatementKobo {
  monthKey: string;
  monthLabel: string;
  openingBalanceKobo: number;
  customerPaymentsKobo: number;
  productCostsKobo: number;
  platformFeesKobo: number;
  paymentFeesKobo: number;
  earningsKobo: number;
  refundsKobo: number;
  withdrawalsKobo: number;
  adjustmentsKobo: number;
  closingBalanceKobo: number;
  transactionCount: number;
}

export interface ProductEarningsBreakdownRow {
  productId: string;
  productName: string;
  category: string;
  completedUnits: number;
  grossSalesKobo: number;
  supplyCostKobo: number;
  feesKobo: number;
  netEarningsKobo: number;
}

export class LedgerValidationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'LedgerValidationError';
    this.code = code;
  }
}

export function getMonthKeyFromIso(isoString: string): string {
  const ms = Date.parse(isoString);
  const date = Number.isFinite(ms) ? new Date(ms) : new Date();
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const d = new Date(Date.UTC(year, monthIndex, 1));
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function computePaystackSandboxFeeSplitKobo(
  totalAmountKobo: number,
  totalFrozenFeeKobo: number,
): { paymentFeeKobo: number; platformFeeKobo: number } {
  const safeTotal = Math.max(0, Math.trunc(totalAmountKobo));
  const safeFee = Math.max(0, Math.trunc(totalFrozenFeeKobo));
  if (safeTotal === 0 || safeFee === 0) {
    return { paymentFeeKobo: 0, platformFeeKobo: 0 };
  }
  // Paystack local collection structure: 1.5% + NGN 100 flat waived below NGN 2,500, capped at NGN 2,000
  const percentPart = Math.round((safeTotal * 150) / 10000);
  const flatPart = safeTotal >= 250000 ? 10000 : 0;
  const estimatedGatewayFee = Math.min(200000, percentPart + flatPart);
  const paymentFeeKobo = Math.min(safeFee, estimatedGatewayFee);
  const platformFeeKobo = safeFee - paymentFeeKobo;
  return { paymentFeeKobo, platformFeeKobo };
}

export function resolveOrderLedgerFeeSplitKobo(order: OrderRecord): {
  platformFeeKobo: number;
  paymentFeeKobo: number;
  isOptionA: boolean;
} {
  const breakdown = getOrderFeeBreakdownKobo(order);
  if (breakdown.isOptionAOrder) {
    return {
      platformFeeKobo: breakdown.platformFeeKobo,
      paymentFeeKobo: breakdown.gatewayFeeKobo,
      isOptionA: true,
    };
  }
  const legacySplit = computePaystackSandboxFeeSplitKobo(order.totalAmountKobo, order.feeKobo);
  return {
    platformFeeKobo: legacySplit.platformFeeKobo,
    paymentFeeKobo: legacySplit.paymentFeeKobo,
    isOptionA: false,
  };
}

export function validateBalancedLedgerEntries(entries: LedgerEntryLine[]): {
  totalDebitKobo: number;
  totalCreditKobo: number;
} {
  if (!Array.isArray(entries) || entries.length < 2 || entries.length > 12) {
    throw new LedgerValidationError(
      'LEDGER_INVALID_ENTRY_COUNT',
      'A double-entry ledger transaction requires between 2 and 12 entry lines.',
    );
  }

  let totalDebitKobo = 0;
  let totalCreditKobo = 0;

  for (const entry of entries) {
    if (!Number.isInteger(entry.amountKobo) || entry.amountKobo <= 0) {
      throw new LedgerValidationError(
        'LEDGER_NON_INTEGER_OR_NON_POSITIVE',
        `Ledger entry amount must be a positive integer in kobo (received ${String(entry.amountKobo)}).`,
      );
    }
    if (entry.direction === 'debit') {
      totalDebitKobo += entry.amountKobo;
    } else if (entry.direction === 'credit') {
      totalCreditKobo += entry.amountKobo;
    } else {
      throw new LedgerValidationError('LEDGER_INVALID_DIRECTION', 'Invalid entry direction.');
    }
  }

  if (totalDebitKobo <= 0 || totalDebitKobo !== totalCreditKobo) {
    throw new LedgerValidationError(
      'LEDGER_UNBALANCED_TRANSACTION',
      `Double-entry invariant failed: debits (${totalDebitKobo} kobo) != credits (${totalCreditKobo} kobo).`,
    );
  }

  return { totalDebitKobo, totalCreditKobo };
}

export function generateLedgerTransactionId(prefix: string, seed: string, nowMs = Date.now()): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'TXN';
  const cleanSeed = seed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-8) || 'RECORD';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `HH-LGR-${cleanPrefix}-${nowMs.toString(36).toUpperCase()}-${cleanSeed}-${rand}`;
}

export function createBalancedLedgerTransaction(params: {
  transactionId: string;
  resellerId: string;
  actorUid: string;
  category: LedgerTransactionCategory;
  description: string;
  orderId?: string;
  withdrawalId?: string;
  reversalOfTransactionId?: string;
  idempotencyKey: string;
  entries: LedgerEntryLine[];
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const { totalDebitKobo, totalCreditKobo } = validateBalancedLedgerEntries(params.entries);
  const occurredAt = params.occurredAtIso || new Date().toISOString();
  const monthKey = getMonthKeyFromIso(occurredAt);

  return {
    transactionId: params.transactionId,
    resellerId: params.resellerId,
    actorUid: params.actorUid,
    category: params.category,
    description: params.description.slice(0, 300),
    orderId: params.orderId ?? '',
    withdrawalId: params.withdrawalId ?? '',
    reversalOfTransactionId: params.reversalOfTransactionId ?? '',
    idempotencyKey: params.idempotencyKey,
    currency: 'NGN',
    environment: 'sandbox',
    posted: true,
    immutable: true,
    totalDebitKobo,
    totalCreditKobo,
    entries: params.entries.map((e) => ({
      accountCode: e.accountCode,
      direction: e.direction,
      amountKobo: Math.trunc(e.amountKobo),
      memo: e.memo.slice(0, 160),
    })),
    monthKey,
    occurredAt,
  };
}

export function buildOrderPaymentLedgerTransaction(params: {
  order: OrderRecord;
  actorUid: string;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const { order, actorUid } = params;
  const totalAmountKobo = Math.trunc(order.totalAmountKobo);
  const totalCostKobo = Math.trunc(order.totalCostKobo);
  const resellerEarningsKobo = Math.trunc(order.resellerEarningsKobo);

  const { paymentFeeKobo, platformFeeKobo } = resolveOrderLedgerFeeSplitKobo(order);

  const entries: LedgerEntryLine[] = [
    {
      accountCode: 'customer_clearing',
      direction: 'debit',
      amountKobo: totalAmountKobo,
      memo: `Customer sandbox payment for ${order.productName}`,
    },
  ];

  // Handle theoretical edge case if a store override caused negative gross margin
  const sumCredits = totalCostKobo + platformFeeKobo + paymentFeeKobo + resellerEarningsKobo;
  if (sumCredits > totalAmountKobo) {
    entries.push({
      accountCode: 'ledger_adjustment_pool',
      direction: 'debit',
      amountKobo: sumCredits - totalAmountKobo,
      memo: 'Negative margin discount absorption',
    });
  }

  if (totalCostKobo > 0) {
    entries.push({
      accountCode: 'supplier_payable',
      direction: 'credit',
      amountKobo: totalCostKobo,
      memo: `Wholesale supply acquisition cost (${order.quantity}x)`,
    });
  }
  if (platformFeeKobo > 0) {
    entries.push({
      accountCode: 'platform_fee_revenue',
      direction: 'credit',
      amountKobo: platformFeeKobo,
      memo: 'HUSTLE HUB platform fee allocation',
    });
  }
  if (paymentFeeKobo > 0) {
    entries.push({
      accountCode: 'payment_processing_fee',
      direction: 'credit',
      amountKobo: paymentFeeKobo,
      memo: 'Paystack sandbox gateway fee allocation',
    });
  }
  if (resellerEarningsKobo > 0) {
    entries.push({
      accountCode: 'reseller_pending_earnings',
      direction: 'credit',
      amountKobo: resellerEarningsKobo,
      memo: 'Pending reseller net margin awaiting fulfilment completion',
    });
  }

  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('PAY', order.orderId),
    resellerId: order.resellerId,
    actorUid,
    category: 'customer_payment',
    description: `Order ${order.orderId} payment verified (${order.quantity}x ${order.productName})`,
    orderId: order.orderId,
    idempotencyKey: `order_paid:${order.orderId}`,
    entries,
    occurredAtIso: params.occurredAtIso || order.createdAt || new Date().toISOString(),
  });
}

export function buildOrderSettlementLedgerTransaction(params: {
  order: OrderRecord;
  actorUid: string;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const { order, actorUid } = params;
  const amount = Math.trunc(order.resellerEarningsKobo);
  if (amount <= 0) {
    throw new LedgerValidationError(
      'ZERO_EARNINGS_SETTLEMENT',
      'Cannot settle an order with zero net reseller earnings.',
    );
  }
  if (order.orderStatus !== 'completed' || order.paymentStatus !== 'paid') {
    throw new LedgerValidationError(
      'ORDER_NOT_ELIGIBLE_FOR_SETTLEMENT',
      `Order ${order.orderId} in state "${order.orderStatus}"/"${order.paymentStatus}" cannot be settled.`,
    );
  }

  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('STL', order.orderId),
    resellerId: order.resellerId,
    actorUid,
    category: 'settlement_release',
    description: `Settled net earnings for completed order ${order.orderId}`,
    orderId: order.orderId,
    idempotencyKey: `order_settle:${order.orderId}`,
    entries: [
      {
        accountCode: 'reseller_pending_earnings',
        direction: 'debit',
        amountKobo: amount,
        memo: `Release pending margin for ${order.orderId}`,
      },
      {
        accountCode: 'reseller_available_balance',
        direction: 'credit',
        amountKobo: amount,
        memo: `Credit available reseller balance for ${order.orderId}`,
      },
    ],
    occurredAtIso: params.occurredAtIso || order.updatedAt || new Date().toISOString(),
  });
}

export function buildOrderRefundReversalLedgerTransaction(params: {
  order: OrderRecord;
  actorUid: string;
  alreadySettled: boolean;
  originalTransactionId: string;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const { order, actorUid, alreadySettled, originalTransactionId } = params;
  const totalAmountKobo = Math.trunc(order.totalAmountKobo);
  const totalCostKobo = Math.trunc(order.totalCostKobo);
  const resellerEarningsKobo = Math.trunc(order.resellerEarningsKobo);
  const { paymentFeeKobo, platformFeeKobo } = resolveOrderLedgerFeeSplitKobo(order);

  const entries: LedgerEntryLine[] = [];

  if (totalCostKobo > 0) {
    entries.push({
      accountCode: 'supplier_payable',
      direction: 'debit',
      amountKobo: totalCostKobo,
      memo: `Reverse wholesale cost on refunded order ${order.orderId}`,
    });
  }
  if (platformFeeKobo > 0) {
    entries.push({
      accountCode: 'platform_fee_revenue',
      direction: 'debit',
      amountKobo: platformFeeKobo,
      memo: `Reverse platform fee on refunded order ${order.orderId}`,
    });
  }
  if (paymentFeeKobo > 0) {
    entries.push({
      accountCode: 'payment_processing_fee',
      direction: 'debit',
      amountKobo: paymentFeeKobo,
      memo: `Reverse payment fee allocation on refunded order ${order.orderId}`,
    });
  }
  if (resellerEarningsKobo > 0) {
    entries.push({
      accountCode: alreadySettled ? 'reseller_available_balance' : 'reseller_pending_earnings',
      direction: 'debit',
      amountKobo: resellerEarningsKobo,
      memo: alreadySettled
        ? `Deduct settled reseller earnings for refunded order ${order.orderId}`
        : `Deduct pending reseller earnings for refunded order ${order.orderId}`,
    });
  }

  const sumDebits = totalCostKobo + platformFeeKobo + paymentFeeKobo + resellerEarningsKobo;
  if (sumDebits > totalAmountKobo) {
    entries.push({
      accountCode: 'ledger_adjustment_pool',
      direction: 'credit',
      amountKobo: sumDebits - totalAmountKobo,
      memo: 'Reverse margin discount absorption',
    });
  }

  entries.push({
    accountCode: 'refund_contra_revenue',
    direction: 'credit',
    amountKobo: totalAmountKobo,
    memo: `Sandbox refund recorded for order ${order.orderId}`,
  });

  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('REV', order.orderId),
    resellerId: order.resellerId,
    actorUid,
    category: 'refund_reversal',
    description: `Refund reversal for order ${order.orderId} (${order.productName})`,
    orderId: order.orderId,
    reversalOfTransactionId: originalTransactionId,
    idempotencyKey: `order_refund:${order.orderId}`,
    entries,
    occurredAtIso: params.occurredAtIso || new Date().toISOString(),
  });
}

export function buildWithdrawalReserveLedgerTransaction(params: {
  withdrawalId: string;
  resellerId: string;
  actorUid: string;
  amountKobo: number;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const amount = Math.trunc(params.amountKobo);
  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('WDR', params.withdrawalId),
    resellerId: params.resellerId,
    actorUid: params.actorUid,
    category: 'withdrawal_reservation',
    description: `Reserved funds for sandbox withdrawal ${params.withdrawalId}`,
    withdrawalId: params.withdrawalId,
    idempotencyKey: `wd_reserve:${params.withdrawalId}`,
    entries: [
      {
        accountCode: 'reseller_available_balance',
        direction: 'debit',
        amountKobo: amount,
        memo: `Lock available balance for withdrawal ${params.withdrawalId}`,
      },
      {
        accountCode: 'reseller_withdrawal_reserved',
        direction: 'credit',
        amountKobo: amount,
        memo: `Hold reserved payout balance for ${params.withdrawalId}`,
      },
    ],
    occurredAtIso: params.occurredAtIso,
  });
}

export function buildWithdrawalReleaseLedgerTransaction(params: {
  withdrawalId: string;
  resellerId: string;
  actorUid: string;
  amountKobo: number;
  reversalOfTransactionId: string;
  reason: string;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const amount = Math.trunc(params.amountKobo);
  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('WDRL', params.withdrawalId),
    resellerId: params.resellerId,
    actorUid: params.actorUid,
    category: 'withdrawal_release',
    description: `Released withdrawal reservation ${params.withdrawalId}: ${params.reason}`,
    withdrawalId: params.withdrawalId,
    reversalOfTransactionId: params.reversalOfTransactionId,
    idempotencyKey: `wd_release:${params.withdrawalId}`,
    entries: [
      {
        accountCode: 'reseller_withdrawal_reserved',
        direction: 'debit',
        amountKobo: amount,
        memo: `Release reserved hold for ${params.withdrawalId}`,
      },
      {
        accountCode: 'reseller_available_balance',
        direction: 'credit',
        amountKobo: amount,
        memo: `Restore available balance from ${params.withdrawalId}`,
      },
    ],
    occurredAtIso: params.occurredAtIso,
  });
}

export function buildWithdrawalCompleteLedgerTransaction(params: {
  withdrawalId: string;
  resellerId: string;
  actorUid: string;
  amountKobo: number;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const amount = Math.trunc(params.amountKobo);
  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('WDC', params.withdrawalId),
    resellerId: params.resellerId,
    actorUid: params.actorUid,
    category: 'withdrawal_completion',
    description: `Sandbox withdrawal completed (${params.withdrawalId} — no real bank payout)`,
    withdrawalId: params.withdrawalId,
    idempotencyKey: `wd_complete:${params.withdrawalId}`,
    entries: [
      {
        accountCode: 'reseller_withdrawal_reserved',
        direction: 'debit',
        amountKobo: amount,
        memo: `Clear reserved hold on completion of ${params.withdrawalId}`,
      },
      {
        accountCode: 'reseller_payout_settled',
        direction: 'credit',
        amountKobo: amount,
        memo: `Record completed sandbox payout ${params.withdrawalId}`,
      },
    ],
    occurredAtIso: params.occurredAtIso,
  });
}

export function buildAdminAdjustmentLedgerTransaction(params: {
  adjustmentId: string;
  resellerId: string;
  adminUid: string;
  direction: 'credit' | 'debit';
  amountKobo: number;
  reason: string;
  reversalOfTransactionId?: string;
  occurredAtIso?: string;
}): LedgerTransactionRecord {
  const amount = Math.trunc(params.amountKobo);
  const entries: LedgerEntryLine[] =
    params.direction === 'credit'
      ? [
          {
            accountCode: 'ledger_adjustment_pool',
            direction: 'debit',
            amountKobo: amount,
            memo: `Admin adjustment debit: ${params.reason}`,
          },
          {
            accountCode: 'reseller_available_balance',
            direction: 'credit',
            amountKobo: amount,
            memo: `Admin credit adjustment: ${params.reason}`,
          },
        ]
      : [
          {
            accountCode: 'reseller_available_balance',
            direction: 'debit',
            amountKobo: amount,
            memo: `Admin debit adjustment: ${params.reason}`,
          },
          {
            accountCode: 'ledger_adjustment_pool',
            direction: 'credit',
            amountKobo: amount,
            memo: `Admin adjustment credit: ${params.reason}`,
          },
        ];

  return createBalancedLedgerTransaction({
    transactionId: generateLedgerTransactionId('ADJ', params.adjustmentId),
    resellerId: params.resellerId,
    actorUid: params.adminUid,
    category: 'adjustment',
    description: `Admin ledger adjustment: ${params.reason}`,
    reversalOfTransactionId: params.reversalOfTransactionId ?? '',
    idempotencyKey: `admin_adj:${params.adjustmentId}`,
    entries,
    occurredAtIso: params.occurredAtIso,
  });
}

function getNetAccountDeltaKobo(
  tx: LedgerTransactionRecord,
  account: LedgerAccountCode,
  creditMinusDebit = true,
): number {
  let delta = 0;
  for (const line of tx.entries) {
    if (line.accountCode !== account) continue;
    const amt = Math.trunc(line.amountKobo);
    if (creditMinusDebit) {
      delta += line.direction === 'credit' ? amt : -amt;
    } else {
      delta += line.direction === 'debit' ? amt : -amt;
    }
  }
  return delta;
}

export function computeWalletSummaryFromLedger(
  transactions: LedgerTransactionRecord[],
  currentMonthKey = getMonthKeyFromIso(new Date().toISOString()),
): ResellerWalletSummaryKobo {
  let availableBalanceKobo = 0;
  let pendingEarningsKobo = 0;
  let reservedForWithdrawalKobo = 0;
  let earningsThisMonthKobo = 0;
  let totalCompletedEarningsKobo = 0;
  let totalWithdrawalsKobo = 0;
  let refundAdjustmentsKobo = 0;
  let adjustmentsNetKobo = 0;
  let grossSalesKobo = 0;
  let productCostsKobo = 0;
  let platformFeesKobo = 0;
  let paymentFeesKobo = 0;
  const settledOrderIds = new Set<string>();
  const paidOrderIds = new Set<string>();
  const refundedOrderIds = new Set<string>();

  for (const tx of transactions) {
    availableBalanceKobo += getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
    pendingEarningsKobo += getNetAccountDeltaKobo(tx, 'reseller_pending_earnings', true);
    reservedForWithdrawalKobo += getNetAccountDeltaKobo(tx, 'reseller_withdrawal_reserved', true);
    totalWithdrawalsKobo += getNetAccountDeltaKobo(tx, 'reseller_payout_settled', true);

    grossSalesKobo += getNetAccountDeltaKobo(tx, 'customer_clearing', false);
    productCostsKobo += getNetAccountDeltaKobo(tx, 'supplier_payable', true);
    platformFeesKobo += getNetAccountDeltaKobo(tx, 'platform_fee_revenue', true);
    paymentFeesKobo += getNetAccountDeltaKobo(tx, 'payment_processing_fee', true);

    if (tx.category === 'settlement_release') {
      const settledAmt = getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
      totalCompletedEarningsKobo += settledAmt;
      if (tx.monthKey === currentMonthKey) {
        earningsThisMonthKobo += settledAmt;
      }
      if (tx.orderId) settledOrderIds.add(tx.orderId);
    } else if (tx.category === 'refund_reversal') {
      const reversedAvail = getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
      const reversedRefund = getNetAccountDeltaKobo(tx, 'refund_contra_revenue', true);
      refundAdjustmentsKobo += reversedRefund;
      if (reversedAvail < 0) {
        totalCompletedEarningsKobo += reversedAvail;
        if (tx.monthKey === currentMonthKey) {
          earningsThisMonthKobo += reversedAvail;
        }
      }
      if (tx.orderId) refundedOrderIds.add(tx.orderId);
    } else if (tx.category === 'customer_payment' && tx.orderId) {
      paidOrderIds.add(tx.orderId);
    } else if (tx.category === 'adjustment') {
      adjustmentsNetKobo += getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
    }
  }

  let pendingSettlementOrderCount = 0;
  for (const oid of paidOrderIds) {
    if (!settledOrderIds.has(oid) && !refundedOrderIds.has(oid)) {
      pendingSettlementOrderCount += 1;
    }
  }

  const grossMarginKobo = Math.max(0, grossSalesKobo - refundAdjustmentsKobo - productCostsKobo);

  return {
    availableBalanceKobo: Math.max(0, availableBalanceKobo),
    pendingEarningsKobo: Math.max(0, pendingEarningsKobo),
    reservedForWithdrawalKobo: Math.max(0, reservedForWithdrawalKobo),
    earningsThisMonthKobo: Math.max(0, earningsThisMonthKobo),
    totalCompletedEarningsKobo: Math.max(0, totalCompletedEarningsKobo),
    totalWithdrawalsKobo: Math.max(0, totalWithdrawalsKobo),
    refundAdjustmentsKobo: Math.max(0, refundAdjustmentsKobo),
    adjustmentsNetKobo,
    grossSalesKobo: Math.max(0, grossSalesKobo),
    productCostsKobo: Math.max(0, productCostsKobo),
    platformFeesKobo: Math.max(0, platformFeesKobo),
    paymentFeesKobo: Math.max(0, paymentFeesKobo),
    grossMarginKobo,
    settledOrderCount: settledOrderIds.size,
    pendingSettlementOrderCount,
  };
}

export function computeMonthlyStatementFromLedger(
  transactions: LedgerTransactionRecord[],
  monthKey: string,
): MonthlyStatementKobo {
  const sorted = [...transactions].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  let openingBalanceKobo = 0;
  let customerPaymentsKobo = 0;
  let productCostsKobo = 0;
  let platformFeesKobo = 0;
  let paymentFeesKobo = 0;
  let earningsKobo = 0;
  let refundsKobo = 0;
  let withdrawalsKobo = 0;
  let adjustmentsKobo = 0;
  let transactionCount = 0;
  let availableDeltaInMonthKobo = 0;

  for (const tx of sorted) {
    const availDelta = getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
    if (tx.monthKey < monthKey) {
      openingBalanceKobo += availDelta;
      continue;
    }
    if (tx.monthKey > monthKey) {
      continue;
    }

    transactionCount += 1;
    availableDeltaInMonthKobo += availDelta;

    if (tx.category === 'customer_payment') {
      customerPaymentsKobo += getNetAccountDeltaKobo(tx, 'customer_clearing', false);
      productCostsKobo += getNetAccountDeltaKobo(tx, 'supplier_payable', true);
      platformFeesKobo += getNetAccountDeltaKobo(tx, 'platform_fee_revenue', true);
      paymentFeesKobo += getNetAccountDeltaKobo(tx, 'payment_processing_fee', true);
    } else if (tx.category === 'settlement_release') {
      earningsKobo += availDelta;
    } else if (tx.category === 'refund_reversal') {
      refundsKobo += getNetAccountDeltaKobo(tx, 'refund_contra_revenue', true);
      productCostsKobo += getNetAccountDeltaKobo(tx, 'supplier_payable', true);
      platformFeesKobo += getNetAccountDeltaKobo(tx, 'platform_fee_revenue', true);
      paymentFeesKobo += getNetAccountDeltaKobo(tx, 'payment_processing_fee', true);
      if (availDelta < 0) {
        earningsKobo += availDelta;
      }
    } else if (tx.category === 'withdrawal_completion') {
      withdrawalsKobo += getNetAccountDeltaKobo(tx, 'reseller_payout_settled', true);
    } else if (tx.category === 'adjustment') {
      adjustmentsKobo += availDelta;
    }
  }

  const closingBalanceKobo = openingBalanceKobo + availableDeltaInMonthKobo;

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    openingBalanceKobo,
    customerPaymentsKobo,
    productCostsKobo: Math.max(0, productCostsKobo),
    platformFeesKobo: Math.max(0, platformFeesKobo),
    paymentFeesKobo: Math.max(0, paymentFeesKobo),
    earningsKobo,
    refundsKobo,
    withdrawalsKobo,
    adjustmentsKobo,
    closingBalanceKobo,
    transactionCount,
  };
}

export function filterLedgerTransactions(
  transactions: LedgerTransactionRecord[],
  filter: LedgerFilterCategory,
): LedgerTransactionRecord[] {
  if (filter === 'all') return transactions;
  return transactions.filter((tx) => {
    switch (filter) {
      case 'earnings':
        return tx.category === 'settlement_release' || tx.category === 'reseller_margin';
      case 'pending':
        return tx.category === 'customer_payment';
      case 'refunds':
        return tx.category === 'refund_reversal';
      case 'withdrawals':
        return (
          tx.category === 'withdrawal_reservation' ||
          tx.category === 'withdrawal_release' ||
          tx.category === 'withdrawal_completion'
        );
      case 'adjustments':
        return tx.category === 'adjustment';
      default:
        return true;
    }
  });
}

export function computeProductEarningsBreakdown(
  orders: OrderRecord[],
): ProductEarningsBreakdownRow[] {
  const byProduct = new Map<string, ProductEarningsBreakdownRow>();
  for (const order of orders) {
    if (order.orderStatus !== 'completed') continue;
    const existing = byProduct.get(order.productId) ?? {
      productId: order.productId,
      productName: order.productName,
      category: order.category,
      completedUnits: 0,
      grossSalesKobo: 0,
      supplyCostKobo: 0,
      feesKobo: 0,
      netEarningsKobo: 0,
    };
    existing.completedUnits += Math.trunc(order.quantity);
    existing.grossSalesKobo += Math.trunc(order.totalAmountKobo);
    existing.supplyCostKobo += Math.trunc(order.totalCostKobo);
    existing.feesKobo += Math.trunc(order.totalFeesKobo ?? order.feeKobo ?? 0);
    existing.netEarningsKobo += Math.trunc(order.resellerEarningsKobo);
    byProduct.set(order.productId, existing);
  }
  return Array.from(byProduct.values()).sort((a, b) => b.netEarningsKobo - a.netEarningsKobo);
}

export interface LedgerReconciliationWithdrawalInput {
  withdrawalId: string;
  resellerId: string;
  grossAmountKobo: number;
  feeKobo: number;
  netPayoutKobo: number;
  status: string;
  reservationTransactionId?: string;
  releaseTransactionId?: string;
  completionTransactionId?: string;
}

export interface LedgerReconciliationDiscrepancy {
  code: string;
  severity: 'error' | 'warning';
  resourceType: 'ledger' | 'transaction' | 'wallet' | 'withdrawal' | 'refund' | 'fee';
  resourceId: string;
  message: string;
  expectedKobo?: number;
  actualKobo?: number;
}

export interface ResellerLedgerReconciliationReport {
  reconciled: boolean;
  errorCount: number;
  warningCount: number;
  checkedTransactionCount: number;
  checkedOrderCount: number;
  checkedWithdrawalCount: number;
  rawAccountBalancesKobo: {
    availableBalanceKobo: number;
    pendingEarningsKobo: number;
    reservedForWithdrawalKobo: number;
    payoutSettledKobo: number;
    customerClearingKobo: number;
    supplierPayableKobo: number;
    platformFeeRevenueKobo: number;
    paymentProcessingFeeKobo: number;
    refundContraRevenueKobo: number;
    adjustmentPoolKobo: number;
  };
  walletSummaryComparison: {
    rawAvailableBalanceKobo: number;
    clampedWalletAvailableKobo: number;
    rawPendingEarningsKobo: number;
    clampedWalletPendingKobo: number;
    expectedActiveWithdrawalReservedKobo: number;
    actualLedgerReservedKobo: number;
  };
  feeReconciliation: {
    netOrderFrozenFeesKobo: number;
    ledgerPlatformFeeRevenueKobo: number;
    ledgerPaymentProcessingFeeKobo: number;
    ledgerCombinedFeesKobo: number;
    estimatedGatewayFeesTotalKobo: number;
    unallocatedGatewayFeeShortfallKobo: number;
  };
  discrepancies: LedgerReconciliationDiscrepancy[];
}

export function reconcileResellerLedger(params: {
  resellerId: string;
  orders: OrderRecord[];
  transactions: LedgerTransactionRecord[];
  withdrawals: LedgerReconciliationWithdrawalInput[];
}): ResellerLedgerReconciliationReport {
  const { resellerId, orders, transactions, withdrawals } = params;
  const discrepancies: LedgerReconciliationDiscrepancy[] = [];

  const resellerTxs = transactions.filter((t) => t.resellerId === resellerId);
  const resellerOrders = orders.filter((o) => o.resellerId === resellerId);
  const resellerWithdrawals = withdrawals.filter((w) => w.resellerId === resellerId);

  let rawAvailableBalanceKobo = 0;
  let rawPendingEarningsKobo = 0;
  let rawReservedForWithdrawalKobo = 0;
  let rawPayoutSettledKobo = 0;
  let rawCustomerClearingKobo = 0;
  let rawSupplierPayableKobo = 0;
  let rawPlatformFeeRevenueKobo = 0;
  let rawPaymentProcessingFeeKobo = 0;
  let rawRefundContraRevenueKobo = 0;
  let rawAdjustmentPoolKobo = 0;

  const txById = new Map<string, LedgerTransactionRecord>();
  const payTxByOrderId = new Map<string, LedgerTransactionRecord>();
  const settleTxByOrderId = new Map<string, LedgerTransactionRecord>();
  const revTxByOrderId = new Map<string, LedgerTransactionRecord>();

  for (const tx of resellerTxs) {
    txById.set(tx.transactionId, tx);

    let lineDebit = 0;
    let lineCredit = 0;
    for (const line of tx.entries) {
      const amt = Math.trunc(line.amountKobo);
      if (!Number.isInteger(line.amountKobo) || line.amountKobo <= 0) {
        discrepancies.push({
          code: 'INVALID_LEDGER_LINE_AMOUNT',
          severity: 'error',
          resourceType: 'transaction',
          resourceId: tx.transactionId,
          message: `Ledger line on "${line.accountCode}" has invalid amount ${String(line.amountKobo)}.`,
        });
      }
      if (line.direction === 'debit') lineDebit += amt;
      else lineCredit += amt;
    }

    if (
      lineDebit <= 0 ||
      lineDebit !== lineCredit ||
      lineDebit !== Math.trunc(tx.totalDebitKobo) ||
      lineCredit !== Math.trunc(tx.totalCreditKobo)
    ) {
      discrepancies.push({
        code: 'UNBALANCED_LEDGER_TRANSACTION',
        severity: 'error',
        resourceType: 'transaction',
        resourceId: tx.transactionId,
        message: `Transaction debits (${lineDebit}) do not equal credits (${lineCredit}).`,
        expectedKobo: lineDebit,
        actualKobo: lineCredit,
      });
    }

    rawAvailableBalanceKobo += getNetAccountDeltaKobo(tx, 'reseller_available_balance', true);
    rawPendingEarningsKobo += getNetAccountDeltaKobo(tx, 'reseller_pending_earnings', true);
    rawReservedForWithdrawalKobo += getNetAccountDeltaKobo(tx, 'reseller_withdrawal_reserved', true);
    rawPayoutSettledKobo += getNetAccountDeltaKobo(tx, 'reseller_payout_settled', true);
    rawCustomerClearingKobo += getNetAccountDeltaKobo(tx, 'customer_clearing', false);
    rawSupplierPayableKobo += getNetAccountDeltaKobo(tx, 'supplier_payable', true);
    rawPlatformFeeRevenueKobo += getNetAccountDeltaKobo(tx, 'platform_fee_revenue', true);
    rawPaymentProcessingFeeKobo += getNetAccountDeltaKobo(tx, 'payment_processing_fee', true);
    rawRefundContraRevenueKobo += getNetAccountDeltaKobo(tx, 'refund_contra_revenue', true);
    rawAdjustmentPoolKobo += getNetAccountDeltaKobo(tx, 'ledger_adjustment_pool', true);

    if (tx.category === 'customer_payment' && tx.orderId) payTxByOrderId.set(tx.orderId, tx);
    if (tx.category === 'settlement_release' && tx.orderId) settleTxByOrderId.set(tx.orderId, tx);
    if (tx.category === 'refund_reversal' && tx.orderId) revTxByOrderId.set(tx.orderId, tx);
  }

  // Flag any negative reseller balance deficits hidden by Math.max(0, ...) clamping
  const walletSummary = computeWalletSummaryFromLedger(resellerTxs);
  if (rawAvailableBalanceKobo < 0) {
    discrepancies.push({
      code: 'NEGATIVE_AVAILABLE_BALANCE',
      severity: 'error',
      resourceType: 'wallet',
      resourceId: resellerId,
      message: `Raw available ledger balance is negative (${rawAvailableBalanceKobo} kobo), masked as ${walletSummary.availableBalanceKobo} in UI summary.`,
      expectedKobo: 0,
      actualKobo: rawAvailableBalanceKobo,
    });
  }
  if (rawPendingEarningsKobo < 0) {
    discrepancies.push({
      code: 'NEGATIVE_PENDING_BALANCE',
      severity: 'error',
      resourceType: 'wallet',
      resourceId: resellerId,
      message: `Raw pending earnings balance is negative (${rawPendingEarningsKobo} kobo).`,
      expectedKobo: 0,
      actualKobo: rawPendingEarningsKobo,
    });
  }
  if (rawReservedForWithdrawalKobo < 0) {
    discrepancies.push({
      code: 'NEGATIVE_RESERVED_BALANCE',
      severity: 'error',
      resourceType: 'wallet',
      resourceId: resellerId,
      message: `Raw withdrawal reserved balance is negative (${rawReservedForWithdrawalKobo} kobo).`,
      expectedKobo: 0,
      actualKobo: rawReservedForWithdrawalKobo,
    });
  }

  // Reconcile withdrawal reservations, releases, and completions
  const activeStatuses = new Set(['requested', 'pending_review', 'approved', 'processing']);
  const releasedStatuses = new Set(['cancelled', 'rejected', 'failed']);
  let expectedActiveReservedKobo = 0;

  for (const wd of resellerWithdrawals) {
    const gross = Math.trunc(wd.grossAmountKobo);
    const resTxId = wd.reservationTransactionId || `lgr_wdr_${wd.withdrawalId}`;
    const relTxId = wd.releaseTransactionId || `lgr_wrl_${wd.withdrawalId}`;
    const compTxId = wd.completionTransactionId || `lgr_wdc_${wd.withdrawalId}`;
    const resTx = txById.get(resTxId);
    const relTx = txById.get(relTxId);
    const compTx = txById.get(compTxId);

    if (!resTx) {
      discrepancies.push({
        code: 'MISSING_WITHDRAWAL_RESERVATION_LEDGER',
        severity: 'error',
        resourceType: 'withdrawal',
        resourceId: wd.withdrawalId,
        message: `Withdrawal "${wd.withdrawalId}" has no matching reservation transaction (${resTxId}).`,
        expectedKobo: gross,
        actualKobo: 0,
      });
    } else {
      const reservedDelta = getNetAccountDeltaKobo(resTx, 'reseller_withdrawal_reserved', true);
      if (reservedDelta !== gross) {
        discrepancies.push({
          code: 'WITHDRAWAL_RESERVATION_AMOUNT_MISMATCH',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Withdrawal reservation amount (${reservedDelta}) differs from gross withdrawal (${gross}).`,
          expectedKobo: gross,
          actualKobo: reservedDelta,
        });
      }
    }

    if (activeStatuses.has(wd.status)) {
      expectedActiveReservedKobo += gross;
      if (relTx || compTx) {
        discrepancies.push({
          code: 'ACTIVE_WITHDRAWAL_HAS_TERMINAL_LEDGER_TX',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Active withdrawal "${wd.withdrawalId}" in "${wd.status}" state unexpectedly has a release or completion ledger tx.`,
        });
      }
    } else if (releasedStatuses.has(wd.status)) {
      if (!relTx) {
        discrepancies.push({
          code: 'MISSING_WITHDRAWAL_RELEASE_LEDGER',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Closed withdrawal "${wd.withdrawalId}" (${wd.status}) is missing release transaction (${relTxId}).`,
        });
      }
      if (compTx) {
        discrepancies.push({
          code: 'RELEASED_WITHDRAWAL_ALSO_COMPLETED',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Withdrawal "${wd.withdrawalId}" (${wd.status}) has both release and completion ledger entries.`,
        });
      }
    } else if (wd.status === 'completed') {
      if (!compTx) {
        discrepancies.push({
          code: 'MISSING_WITHDRAWAL_COMPLETION_LEDGER',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Completed withdrawal "${wd.withdrawalId}" is missing completion transaction (${compTxId}).`,
        });
      }
      if (relTx) {
        discrepancies.push({
          code: 'COMPLETED_WITHDRAWAL_ALSO_RELEASED',
          severity: 'error',
          resourceType: 'withdrawal',
          resourceId: wd.withdrawalId,
          message: `Completed withdrawal "${wd.withdrawalId}" unexpectedly also has a release transaction.`,
        });
      }
    }
  }

  if (expectedActiveReservedKobo !== rawReservedForWithdrawalKobo) {
    discrepancies.push({
      code: 'RESERVED_BALANCE_WITHDRAWAL_MISMATCH',
      severity: 'error',
      resourceType: 'withdrawal',
      resourceId: resellerId,
      message: `Ledger reserved balance (${rawReservedForWithdrawalKobo} kobo) does not match active withdrawals (${expectedActiveReservedKobo} kobo).`,
      expectedKobo: expectedActiveReservedKobo,
      actualKobo: rawReservedForWithdrawalKobo,
    });
  }

  // Reconcile orders, refunds & platform vs gateway fees
  const paidOrderStates = new Set([
    'paid',
    'processing',
    'fulfilled',
    'completed',
    'refund_pending',
    'refunded',
  ]);
  let netOrderFrozenFeesKobo = 0;
  let estimatedGatewayFeesTotalKobo = 0;
  let unallocatedGatewayFeeShortfallKobo = 0;

  for (const order of resellerOrders) {
    const isPaidLifecycle =
      paidOrderStates.has(order.orderStatus) ||
      order.paymentStatus === 'paid' ||
      order.paymentStatus === 'refunded';
    if (!isPaidLifecycle) continue;

    const payTx = payTxByOrderId.get(order.orderId);
    if (!payTx) {
      discrepancies.push({
        code: 'MISSING_ORDER_PAYMENT_LEDGER',
        severity: 'error',
        resourceType: 'ledger',
        resourceId: order.orderId,
        message: `Paid order "${order.orderId}" (${order.orderStatus}) has no customer_payment ledger transaction.`,
      });
    }

    if (order.orderStatus === 'completed' && order.paymentStatus === 'paid' && order.resellerEarningsKobo > 0) {
      if (!settleTxByOrderId.has(order.orderId)) {
        discrepancies.push({
          code: 'MISSING_ORDER_SETTLEMENT_LEDGER',
          severity: 'error',
          resourceType: 'ledger',
          resourceId: order.orderId,
          message: `Completed order "${order.orderId}" has not been settled to available balance.`,
        });
      }
    }

    if (order.orderStatus === 'refunded') {
      const revTx = revTxByOrderId.get(order.orderId);
      if (!revTx) {
        discrepancies.push({
          code: 'MISSING_REFUND_REVERSAL_LEDGER',
          severity: 'error',
          resourceType: 'refund',
          resourceId: order.orderId,
          message: `Refunded order "${order.orderId}" has no refund_reversal ledger transaction.`,
        });
      } else {
        const expectedOriginalId = payTx?.transactionId || `lgr_pay_${order.orderId}`;
        if (revTx.reversalOfTransactionId !== expectedOriginalId) {
          discrepancies.push({
            code: 'REFUND_REVERSAL_LINK_MISMATCH',
            severity: 'error',
            resourceType: 'refund',
            resourceId: revTx.transactionId,
            message: `Refund reversal references "${revTx.reversalOfTransactionId}" instead of "${expectedOriginalId}".`,
          });
        }
        const contra = getNetAccountDeltaKobo(revTx, 'refund_contra_revenue', true);
        if (contra !== Math.trunc(order.totalAmountKobo)) {
          discrepancies.push({
            code: 'REFUND_REVERSAL_AMOUNT_MISMATCH',
            severity: 'error',
            resourceType: 'refund',
            resourceId: revTx.transactionId,
            message: `Refund reversal gross amount (${contra}) does not match order total (${order.totalAmountKobo}).`,
            expectedKobo: Math.trunc(order.totalAmountKobo),
            actualKobo: contra,
          });
        }
      }
    } else {
      const feeSplit = resolveOrderLedgerFeeSplitKobo(order);
      if (feeSplit.isOptionA) {
        const expectedTotalFees = feeSplit.platformFeeKobo + feeSplit.paymentFeeKobo;
        const recordedTotalFees = Math.trunc(order.totalFeesKobo ?? order.feeKobo);
        netOrderFrozenFeesKobo += recordedTotalFees;
        estimatedGatewayFeesTotalKobo += feeSplit.paymentFeeKobo;
        if (recordedTotalFees !== expectedTotalFees || Math.trunc(order.feeKobo) !== expectedTotalFees) {
          discrepancies.push({
            code: 'OPTION_A_FEE_SUM_MISMATCH',
            severity: 'error',
            resourceType: 'fee',
            resourceId: order.orderId,
            message: `Order "${order.orderId}" totalFeesKobo (${recordedTotalFees}) does not equal platformFeeKobo (${feeSplit.platformFeeKobo}) + gatewayFeeKobo (${feeSplit.paymentFeeKobo}).`,
            expectedKobo: expectedTotalFees,
            actualKobo: recordedTotalFees,
          });
        }
      } else {
        netOrderFrozenFeesKobo += Math.trunc(order.feeKobo);
        const total = Math.max(0, Math.trunc(order.totalAmountKobo));
        const frozenFee = Math.max(0, Math.trunc(order.feeKobo));
        const percentPart = Math.round((total * 150) / 10000);
        const flatPart = total >= 250000 ? 10000 : 0;
        const estimatedGatewayFee = total > 0 ? Math.min(200000, percentPart + flatPart) : 0;
        estimatedGatewayFeesTotalKobo += estimatedGatewayFee;
        if (estimatedGatewayFee > frozenFee) {
          const shortfall = estimatedGatewayFee - frozenFee;
          unallocatedGatewayFeeShortfallKobo += shortfall;
          discrepancies.push({
            code: 'GATEWAY_FEE_EXCEEDS_FROZEN_PLATFORM_FEE',
            severity: 'warning',
            resourceType: 'fee',
            resourceId: order.orderId,
            message: `Order "${order.orderId}" frozen 2.5% fee (${frozenFee} kobo) is lower than estimated Paystack gateway fee (${estimatedGatewayFee} kobo), leaving ₦0 platform fee revenue and ${shortfall} kobo unallocated gateway shortfall.`,
            expectedKobo: estimatedGatewayFee,
            actualKobo: frozenFee,
          });
        } else if (estimatedGatewayFee > 0 && frozenFee > estimatedGatewayFee) {
          const residualPlatform = frozenFee - estimatedGatewayFee;
          if (residualPlatform < frozenFee) {
            discrepancies.push({
              code: 'PLATFORM_FEE_REDUCED_BY_GATEWAY_SPLIT',
              severity: 'warning',
              resourceType: 'fee',
              resourceId: order.orderId,
              message: `Order "${order.orderId}" splits frozen 2.5% fee (${frozenFee} kobo) into gateway (${estimatedGatewayFee} kobo) + net platform revenue (${residualPlatform} kobo).`,
              expectedKobo: frozenFee,
              actualKobo: residualPlatform,
            });
          }
        }
      }
    }
  }

  for (const revTx of revTxByOrderId.values()) {
    if (!txById.has(revTx.reversalOfTransactionId) && !payTxByOrderId.has(revTx.orderId)) {
      discrepancies.push({
        code: 'ORPHAN_REFUND_REVERSAL',
        severity: 'error',
        resourceType: 'refund',
        resourceId: revTx.transactionId,
        message: `Refund reversal "${revTx.transactionId}" has no matching original customer payment transaction.`,
      });
    }
  }

  const ledgerCombinedFeesKobo = rawPlatformFeeRevenueKobo + rawPaymentProcessingFeeKobo;
  if (ledgerCombinedFeesKobo !== netOrderFrozenFeesKobo) {
    discrepancies.push({
      code: 'ORDER_FROZEN_FEE_LEDGER_MISMATCH',
      severity: 'error',
      resourceType: 'fee',
      resourceId: resellerId,
      message: `Combined ledger fees (${ledgerCombinedFeesKobo} kobo) do not equal net active order frozen fees (${netOrderFrozenFeesKobo} kobo).`,
      expectedKobo: netOrderFrozenFeesKobo,
      actualKobo: ledgerCombinedFeesKobo,
    });
  }

  const errorCount = discrepancies.filter((d) => d.severity === 'error').length;
  const warningCount = discrepancies.filter((d) => d.severity === 'warning').length;

  return {
    reconciled: errorCount === 0,
    errorCount,
    warningCount,
    checkedTransactionCount: resellerTxs.length,
    checkedOrderCount: resellerOrders.length,
    checkedWithdrawalCount: resellerWithdrawals.length,
    rawAccountBalancesKobo: {
      availableBalanceKobo: rawAvailableBalanceKobo,
      pendingEarningsKobo: rawPendingEarningsKobo,
      reservedForWithdrawalKobo: rawReservedForWithdrawalKobo,
      payoutSettledKobo: rawPayoutSettledKobo,
      customerClearingKobo: rawCustomerClearingKobo,
      supplierPayableKobo: rawSupplierPayableKobo,
      platformFeeRevenueKobo: rawPlatformFeeRevenueKobo,
      paymentProcessingFeeKobo: rawPaymentProcessingFeeKobo,
      refundContraRevenueKobo: rawRefundContraRevenueKobo,
      adjustmentPoolKobo: rawAdjustmentPoolKobo,
    },
    walletSummaryComparison: {
      rawAvailableBalanceKobo,
      clampedWalletAvailableKobo: walletSummary.availableBalanceKobo,
      rawPendingEarningsKobo,
      clampedWalletPendingKobo: walletSummary.pendingEarningsKobo,
      expectedActiveWithdrawalReservedKobo: expectedActiveReservedKobo,
      actualLedgerReservedKobo: rawReservedForWithdrawalKobo,
    },
    feeReconciliation: {
      netOrderFrozenFeesKobo,
      ledgerPlatformFeeRevenueKobo: rawPlatformFeeRevenueKobo,
      ledgerPaymentProcessingFeeKobo: rawPaymentProcessingFeeKobo,
      ledgerCombinedFeesKobo,
      estimatedGatewayFeesTotalKobo,
      unallocatedGatewayFeeShortfallKobo,
    },
    discrepancies,
  };
}

