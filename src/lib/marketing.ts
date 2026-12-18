import type { OrderRecord } from './orders.ts';

export interface CustomerProfileRecord {
  customerKey: string;
  resellerId: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  registrationDate: string;
  orderCount: number;
  paidOrderCount: number;
  refundedOrderCount: number;
  totalSpendKobo: number;
  lastOrderDate: string;
  status: 'active' | 'anonymized';
  notes: string;
  updatedAt?: string;
}

export interface CustomerOverrideRecord {
  customerKey: string;
  resellerId: string;
  displayName?: string;
  notes?: string;
  status?: 'active' | 'anonymized';
  updatedAt?: string;
}

export interface TrackingLinkRecord {
  linkId: string;
  resellerId: string;
  storeSlug: string;
  label: string;
  campaign: string;
  channel: 'whatsapp' | 'instagram' | 'tiktok' | 'qr_print' | 'direct' | 'other';
  token: string;
  destinationPath: string;
  active: boolean;
  totalVisits: number;
  uniqueVisits: number;
  attributedOrders: number;
  attributedRevenueKobo: number;
  createdAt: string;
  updatedAt?: string;
}

export interface TrackingVisitRecord {
  visitId: string;
  linkId: string;
  resellerId: string;
  token: string;
  utcDate: string; // YYYY-MM-DD in UTC
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreNoticeRecord {
  resellerId: string;
  storeSlug: string;
  title: string;
  message: string;
  tone: 'info' | 'promo' | 'hours';
  enabled: boolean;
  expiresAt: string;
  updatedAt: string;
}

export interface ReferralConfigRecord {
  resellerId: string;
  enabled: boolean;
  rewardType: 'fixed_kobo' | 'percentage_bps';
  rewardValue: number; // kobo when fixed_kobo, basis points when percentage_bps
  maxRewardPerOrderKobo: number;
  minimumOrderAmountKobo: number;
  referralCodePrefix: string;
  updatedAt: string;
}

export type ReferralStatus =
  | 'pending_order'
  | 'qualified'
  | 'reversed_refund'
  | 'rejected_abuse';

export interface ReferralRecord {
  referralId: string;
  resellerId: string;
  orderId: string;
  referrerUid: string;
  referrerEmail: string;
  referredCustomerUid: string;
  referredCustomerEmail: string;
  referralCode: string;
  rewardAmountKobo: number;
  orderEarningsKobo: number;
  status: ReferralStatus;
  rejectionReason: string;
  createdAt: string;
  updatedAt?: string;
}

export const DEFAULT_REFERRAL_CONFIG: Omit<ReferralConfigRecord, 'resellerId' | 'updatedAt'> = {
  enabled: false,
  rewardType: 'fixed_kobo',
  rewardValue: 50_000, // ₦500
  maxRewardPerOrderKobo: 150_000, // ₦1,500
  minimumOrderAmountKobo: 200_000, // ₦2,000
  referralCodePrefix: 'HHREF',
};

const SUSPICIOUS_NOTICE_PATTERNS = [
  /https?:\/\//i,
  /javascript:/i,
  /data:/i,
  /bit\.ly|tinyurl|t\.me\//i,
  /send money directly|personal bank account|transfer directly to/i,
];

export function buildCustomerKey(resellerId: string, customerUid: string): string {
  const safeReseller = resellerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const safeCust = customerUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return `cust_${safeReseller}_${safeCust}`;
}

export function deriveStoreCustomersFromOrders(
  resellerId: string,
  orders: OrderRecord[],
  overrides: CustomerOverrideRecord[] = [],
): CustomerProfileRecord[] {
  const overrideMap = new Map<string, CustomerOverrideRecord>();
  for (const ov of overrides) {
    if (ov.resellerId === resellerId) {
      overrideMap.set(ov.customerKey, ov);
    }
  }

  const byCustomer = new Map<string, CustomerProfileRecord>();

  for (const order of orders) {
    if (order.resellerId !== resellerId) continue;
    const customerKey = buildCustomerKey(resellerId, order.customerUid);
    const created = order.createdAt || new Date().toISOString();
    const existing = byCustomer.get(customerKey);

    const isPaidNonRefunded =
      order.paymentStatus === 'paid' &&
      order.orderStatus !== 'refunded' &&
      order.orderStatus !== 'failed';
    const isRefunded = order.orderStatus === 'refunded' || order.paymentStatus === 'refunded';
    const spendDelta = isPaidNonRefunded ? Math.trunc(order.totalAmountKobo) : 0;

    if (!existing) {
      byCustomer.set(customerKey, {
        customerKey,
        resellerId,
        customerUid: order.customerUid,
        customerName: order.customerName || 'Store Buyer',
        customerEmail: order.customerEmail || '',
        registrationDate: created,
        orderCount: 1,
        paidOrderCount: isPaidNonRefunded ? 1 : 0,
        refundedOrderCount: isRefunded ? 1 : 0,
        totalSpendKobo: spendDelta,
        lastOrderDate: created,
        status: 'active',
        notes: '',
      });
    } else {
      existing.orderCount += 1;
      existing.paidOrderCount += isPaidNonRefunded ? 1 : 0;
      existing.refundedOrderCount += isRefunded ? 1 : 0;
      existing.totalSpendKobo += spendDelta;
      if (Date.parse(created) < Date.parse(existing.registrationDate)) {
        existing.registrationDate = created;
      }
      if (Date.parse(created) > Date.parse(existing.lastOrderDate)) {
        existing.lastOrderDate = created;
      }
    }
  }

  const results: CustomerProfileRecord[] = [];
  for (const rec of byCustomer.values()) {
    const ov = overrideMap.get(rec.customerKey);
    if (ov) {
      if (ov.status === 'anonymized') {
        results.push({
          ...rec,
          customerName: 'Anonymized Customer',
          customerEmail: 'redacted@privacy.local',
          status: 'anonymized',
          notes: ov.notes ?? 'Customer details anonymized per privacy request.',
          updatedAt: ov.updatedAt,
        });
        continue;
      }
      results.push({
        ...rec,
        customerName: ov.displayName?.trim() || rec.customerName,
        notes: ov.notes ?? rec.notes,
        updatedAt: ov.updatedAt,
      });
      continue;
    }
    results.push(rec);
  }

  return results.sort((a, b) => Date.parse(b.lastOrderDate) - Date.parse(a.lastOrderDate));
}

export function buildTrackingDestinationPath(storeSlug: string, trackingToken: string): string {
  const cleanSlug = storeSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'demo-store';
  const cleanToken = trackingToken.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `/orders?store=${encodeURIComponent(cleanSlug)}&trk=${encodeURIComponent(cleanToken)}`;
}

export function buildStorefrontQrUrl(
  origin: string,
  storeSlug: string,
  trackingToken?: string,
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanSlug = storeSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!cleanSlug) return '';
  const trkQuery = trackingToken ? `&trk=${encodeURIComponent(trackingToken.trim())}` : '';
  return `${cleanOrigin}/orders?store=${encodeURIComponent(cleanSlug)}${trkQuery}`;
}

export function validateStoreNoticeContent(params: {
  title: string;
  message: string;
  expiresAt?: string;
}): { valid: boolean; reason?: string } {
  const title = params.title.trim();
  const message = params.message.trim();
  if (title.length < 3 || title.length > 90) {
    return { valid: false, reason: 'Notice headline must be between 3 and 90 characters.' };
  }
  if (message.length < 5 || message.length > 280) {
    return { valid: false, reason: 'Notice message must be between 5 and 280 characters.' };
  }
  for (const pattern of SUSPICIOUS_NOTICE_PATTERNS) {
    if (pattern.test(title) || pattern.test(message)) {
      return {
        valid: false,
        reason:
          'Store notices cannot contain external URLs, scripts, or off-platform payment instructions.',
      };
    }
  }
  if (params.expiresAt && params.expiresAt.trim()) {
    const parsed = Date.parse(params.expiresAt);
    if (!Number.isFinite(parsed)) {
      return { valid: false, reason: 'Notice expiry timestamp must be a valid ISO date.' };
    }
  }
  return { valid: true };
}

export function isStoreNoticeCurrentlyActive(
  notice: Pick<StoreNoticeRecord, 'enabled' | 'expiresAt'> | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!notice || !notice.enabled) return false;
  if (!notice.expiresAt || !notice.expiresAt.trim()) return true;
  const expMs = Date.parse(notice.expiresAt);
  return Number.isFinite(expMs) && expMs > nowMs;
}

export function computeReferralRewardKobo(params: {
  config: Pick<
    ReferralConfigRecord,
    'enabled' | 'rewardType' | 'rewardValue' | 'maxRewardPerOrderKobo' | 'minimumOrderAmountKobo'
  >;
  orderTotalAmountKobo: number;
  orderResellerEarningsKobo: number;
}): number {
  if (!params.config.enabled) return 0;
  const orderTotal = Math.trunc(params.orderTotalAmountKobo);
  const earnings = Math.max(0, Math.trunc(params.orderResellerEarningsKobo));
  if (orderTotal < Math.trunc(params.config.minimumOrderAmountKobo) || earnings <= 0) {
    return 0;
  }

  const rawReward =
    params.config.rewardType === 'fixed_kobo'
      ? Math.trunc(params.config.rewardValue)
      : Math.floor((earnings * Math.trunc(params.config.rewardValue)) / 10000);

  // Strict cap: never exceed configured per-order max OR 50% of reseller's actual net earnings on the order
  const earningsCap = Math.floor(earnings * 0.5);
  return Math.max(0, Math.min(rawReward, Math.trunc(params.config.maxRewardPerOrderKobo), earningsCap));
}

export function validateReferralQualification(params: {
  config: ReferralConfigRecord;
  referrerUid: string;
  referrerEmail: string;
  customerUid: string;
  customerEmail: string;
  orderStatus: OrderRecord['orderStatus'];
  paymentStatus: OrderRecord['paymentStatus'];
  orderTotalAmountKobo: number;
  orderResellerEarningsKobo: number;
  hasPriorReferralForCustomerInStore: boolean;
}): {
  qualified: boolean;
  rewardAmountKobo: number;
  code?: string;
  reason?: string;
} {
  if (!params.config.enabled) {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'REFERRAL_DISABLED',
      reason: 'Referral rewards are disabled for this store.',
    };
  }
  if (
    params.referrerUid.trim() === params.customerUid.trim() ||
    (params.referrerEmail.trim() &&
      params.referrerEmail.trim().toLowerCase() === params.customerEmail.trim().toLowerCase())
  ) {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'SELF_REFERRAL_BLOCKED',
      reason: 'Self-referrals are blocked.',
    };
  }
  if (params.hasPriorReferralForCustomerInStore) {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'DUPLICATE_REFERRAL_CLAIM',
      reason: 'Customer has already claimed a referral reward on this store.',
    };
  }
  if (params.orderStatus === 'refunded' || params.paymentStatus === 'refunded') {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'REFUNDED_ORDER_EXCLUDED',
      reason: 'Refunded orders are excluded from referral rewards.',
    };
  }
  if (params.orderStatus === 'failed' || params.paymentStatus !== 'paid') {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'ORDER_NOT_PAID',
      reason: 'Only paid non-refunded orders qualify for referral rewards.',
    };
  }
  const rewardAmountKobo = computeReferralRewardKobo({
    config: params.config,
    orderTotalAmountKobo: params.orderTotalAmountKobo,
    orderResellerEarningsKobo: params.orderResellerEarningsKobo,
  });
  if (rewardAmountKobo <= 0) {
    return {
      qualified: false,
      rewardAmountKobo: 0,
      code: 'REWARD_NOT_ELIGIBLE',
      reason: 'Order does not meet minimum amount or net earnings requirement for a referral reward.',
    };
  }
  return { qualified: true, rewardAmountKobo };
}
