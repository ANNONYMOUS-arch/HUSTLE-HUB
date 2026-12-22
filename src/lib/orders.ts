import { DEFAULT_PLATFORM_FEE_BPS, type SubscriptionEligibility } from './catalog.ts';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'fulfilled'
  | 'completed'
  | 'failed'
  | 'refund_pending'
  | 'refunded';

export type OrderPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type FulfilmentStatus = 'unfulfilled' | 'queued' | 'delivered' | 'failed' | 'cancelled';

export type RefundStatus = 'requested' | 'approved_recorded' | 'rejected';

export interface OrderFinancialSnapshotKobo {
  quantity: number;
  unitSellingPriceKobo: number;
  unitCostKobo: number;
  platformFeeRateBps: number;
  platformFeeKobo?: number;
  gatewayFeeKobo?: number;
  gatewayFeeEstimated?: boolean;
  totalFeesKobo?: number;
  totalAmountKobo: number;
  totalCostKobo: number;
  feeKobo: number;
  grossMarginKobo: number;
  resellerEarningsKobo: number;
  currency: 'NGN';
}

export class InsufficientSellingMarginError extends Error {
  code = 'INSUFFICIENT_SELLING_MARGIN';
  requiredMinimumTotalKobo: number;
  actualTotalKobo: number;

  constructor(message: string, requiredMinimumTotalKobo: number, actualTotalKobo: number) {
    super(message);
    this.name = 'InsufficientSellingMarginError';
    this.requiredMinimumTotalKobo = requiredMinimumTotalKobo;
    this.actualTotalKobo = actualTotalKobo;
  }
}

/**
 * Estimates Paystack Nigeria collection processing fee in integer kobo:
 * 1.5% + NGN 100 flat fee (NGN 100 waived for transactions below NGN 2,500), capped at NGN 2,000.
 * Explicitly treated as a sandbox estimate until live Paystack settlement verification.
 */
export function estimatePaystackGatewayFeeKobo(totalAmountKobo: number): number {
  const safeTotal = Math.max(0, Math.trunc(totalAmountKobo));
  if (safeTotal === 0) return 0;
  const percentPart = Math.round((safeTotal * 150) / 10000);
  const flatPart = safeTotal >= 250_000 ? 10_000 : 0;
  return Math.min(200_000, percentPart + flatPart);
}

export function getOrderFeeBreakdownKobo(
  order: Pick<
    OrderFinancialSnapshotKobo,
    'totalAmountKobo' | 'feeKobo' | 'platformFeeKobo' | 'gatewayFeeKobo' | 'gatewayFeeEstimated' | 'totalFeesKobo'
  >,
): {
  platformFeeKobo: number;
  gatewayFeeKobo: number;
  gatewayFeeEstimated: boolean;
  totalFeesKobo: number;
  isOptionAOrder: boolean;
} {
  if (
    typeof order.platformFeeKobo === 'number' &&
    typeof order.gatewayFeeKobo === 'number'
  ) {
    const platformFeeKobo = Math.max(0, Math.trunc(order.platformFeeKobo));
    const gatewayFeeKobo = Math.max(0, Math.trunc(order.gatewayFeeKobo));
    const totalFeesKobo =
      typeof order.totalFeesKobo === 'number'
        ? Math.max(0, Math.trunc(order.totalFeesKobo))
        : platformFeeKobo + gatewayFeeKobo;
    return {
      platformFeeKobo,
      gatewayFeeKobo,
      gatewayFeeEstimated: order.gatewayFeeEstimated !== false,
      totalFeesKobo,
      isOptionAOrder: true,
    };
  }

  // Legacy historical order preserved intact: report original feeKobo alongside estimated split
  const legacyFee = Math.max(0, Math.trunc(order.feeKobo || 0));
  const estGateway = estimatePaystackGatewayFeeKobo(order.totalAmountKobo);
  const gatewayFeeKobo = Math.min(legacyFee, estGateway);
  const platformFeeKobo = legacyFee - gatewayFeeKobo;
  return {
    platformFeeKobo,
    gatewayFeeKobo,
    gatewayFeeEstimated: true,
    totalFeesKobo: legacyFee,
    isOptionAOrder: false,
  };
}

export interface VirtualNumberOrderSelection {
  isoCode: string;
  countryName: string;
  dialCode: string;
  serviceCode: 'whatsapp_business' | 'telegram' | 'sms_verification' | 'voice_business' | 'ecommerce_otp';
  serviceLabel: string;
  numberType: 'local' | 'mobile' | 'toll_free' | 'otp_verification';
  availabilityMode: 'demo_sandbox' | 'live_supplier';
  reservationId: string;
  demoPreviewIdentifier: string;
}

export interface OrderRecord extends OrderFinancialSnapshotKobo {
  orderId: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  resellerId: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  productName: string;
  category: string;
  subscriptionEligibility: SubscriptionEligibility;
  orderStatus: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  fulfilmentStatus: FulfilmentStatus;
  previousOrderStatus: OrderStatus | '';
  paymentReference: string;
  fulfilmentReference: string;
  fulfilmentNote: string;
  trackingLinkId?: string;
  trackingToken?: string;
  referralCode?: string;
  referrerUid?: string;
  referrerEmail?: string;
  virtualNumberSelection?: VirtualNumberOrderSelection;
  idempotencyKey?: string;
  environment: 'sandbox';
  isDemoOrder: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RefundRecord {
  refundId: string;
  orderId: string;
  storeId: string;
  resellerId: string;
  customerUid: string;
  initiatingUid: string;
  refundReason: string;
  refundAmountKobo: number;
  currency: 'NGN';
  refundStatus: RefundStatus;
  reviewedByAdminUid: string;
  reviewNotes: string;
  environment: 'sandbox';
  livePayoutExecuted: false;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResellerOrdersSummaryKobo {
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  completedOrders: number;
  failedOrders: number;
  refundedOrders: number;
  grossPaidVolumeKobo: number;
  completedSalesKobo: number;
  completedCostKobo: number;
  completedFeesKobo: number;
  completedNetEarningsKobo: number;
  refundedAmountKobo: number;
}

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, ReadonlyArray<OrderStatus>> = {
  pending_payment: ['paid', 'failed'],
  paid: ['processing', 'failed', 'refund_pending'],
  processing: ['fulfilled', 'failed', 'refund_pending'],
  fulfilled: ['completed', 'refund_pending'],
  completed: ['refund_pending'],
  failed: [],
  refund_pending: ['refunded', 'paid', 'processing', 'fulfilled', 'completed'],
  refunded: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function isOrderEligibleForRefund(order: Pick<OrderRecord, 'orderStatus' | 'paymentStatus'>): boolean {
  if (order.paymentStatus !== 'paid') {
    return false;
  }
  return (
    order.orderStatus === 'paid' ||
    order.orderStatus === 'processing' ||
    order.orderStatus === 'fulfilled' ||
    order.orderStatus === 'completed'
  );
}

export function computeOrderFinancialSnapshotKobo(params: {
  unitSellingPriceKobo: number;
  unitCostKobo: number;
  quantity: number;
  platformFeeRateBps?: number;
}): OrderFinancialSnapshotKobo {
  const quantity = Math.max(1, Math.min(50, Math.trunc(params.quantity)));
  const unitSellingPriceKobo = Math.max(0, Math.trunc(params.unitSellingPriceKobo));
  const unitCostKobo = Math.max(0, Math.trunc(params.unitCostKobo));
  const platformFeeRateBps = Math.max(
    0,
    Math.min(5000, Math.trunc(params.platformFeeRateBps ?? DEFAULT_PLATFORM_FEE_BPS)),
  );

  const totalAmountKobo = unitSellingPriceKobo * quantity;
  const totalCostKobo = unitCostKobo * quantity;
  const platformFeeKobo = Math.round((totalAmountKobo * platformFeeRateBps) / 10000);
  const gatewayFeeKobo = estimatePaystackGatewayFeeKobo(totalAmountKobo);
  const totalFeesKobo = platformFeeKobo + gatewayFeeKobo;
  const grossMarginKobo = totalAmountKobo - totalCostKobo - totalFeesKobo;

  if (grossMarginKobo < 0) {
    const minimumRequired = totalCostKobo + totalFeesKobo;
    throw new InsufficientSellingMarginError(
      `Selling total (${totalAmountKobo} kobo) does not cover wholesale cost (${totalCostKobo} kobo), platform fee (${platformFeeKobo} kobo), and estimated Paystack fee (${gatewayFeeKobo} kobo). Increase selling price or markup before checkout.`,
      minimumRequired,
      totalAmountKobo,
    );
  }

  return {
    quantity,
    unitSellingPriceKobo,
    unitCostKobo,
    platformFeeRateBps,
    platformFeeKobo,
    gatewayFeeKobo,
    gatewayFeeEstimated: true,
    totalFeesKobo,
    totalAmountKobo,
    totalCostKobo,
    feeKobo: totalFeesKobo,
    grossMarginKobo,
    resellerEarningsKobo: grossMarginKobo,
    currency: 'NGN',
  };
}

export function summarizeResellerOrdersKobo(orders: OrderRecord[]): ResellerOrdersSummaryKobo {
  let pendingOrders = 0;
  let processingOrders = 0;
  let completedOrders = 0;
  let failedOrders = 0;
  let refundedOrders = 0;
  let grossPaidVolumeKobo = 0;
  let completedSalesKobo = 0;
  let completedCostKobo = 0;
  let completedFeesKobo = 0;
  let completedNetEarningsKobo = 0;
  let refundedAmountKobo = 0;

  for (const order of orders) {
    switch (order.orderStatus) {
      case 'pending_payment':
        pendingOrders += 1;
        break;
      case 'paid':
      case 'processing':
      case 'fulfilled':
      case 'refund_pending':
        processingOrders += 1;
        grossPaidVolumeKobo += Math.trunc(order.totalAmountKobo || 0);
        break;
      case 'completed':
        completedOrders += 1;
        grossPaidVolumeKobo += Math.trunc(order.totalAmountKobo || 0);
        completedSalesKobo += Math.trunc(order.totalAmountKobo || 0);
        completedCostKobo += Math.trunc(order.totalCostKobo || 0);
        completedFeesKobo += Math.trunc(order.totalFeesKobo ?? order.feeKobo ?? 0);
        completedNetEarningsKobo += Math.trunc(order.resellerEarningsKobo || 0);
        break;
      case 'failed':
        failedOrders += 1;
        break;
      case 'refunded':
        refundedOrders += 1;
        refundedAmountKobo += Math.trunc(order.totalAmountKobo || 0);
        break;
    }
  }

  return {
    totalOrders: orders.length,
    pendingOrders,
    processingOrders,
    completedOrders,
    failedOrders,
    refundedOrders,
    grossPaidVolumeKobo,
    completedSalesKobo,
    completedCostKobo,
    completedFeesKobo,
    completedNetEarningsKobo,
    refundedAmountKobo,
  };
}

export function generateOrderId(uid: string, nowMs = Date.now()): string {
  const datePart = new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '');
  const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'CUST';
  const randPart = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, '0');
  return `HH-ORD-${datePart}-${cleanUid}-${randPart}`;
}

export function generateRefundId(orderId: string, nowMs = Date.now()): string {
  const suffix = orderId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'ORDER';
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `HH-REF-${nowMs.toString(36).toUpperCase()}-${suffix}-${randPart}`;
}
