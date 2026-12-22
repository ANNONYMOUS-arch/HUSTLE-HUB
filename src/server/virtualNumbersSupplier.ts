import crypto from 'node:crypto';
import type { PlanId } from '../data/pricing.ts';
import {
  resolveCountryAvailabilitySummary,
  type CountryAvailabilitySummary,
  type VirtualNumberAvailabilityStatus,
  type VirtualNumberServiceCode,
  type VirtualNumberType,
} from '../lib/virtualNumbers.ts';

export type VirtualNumberReservationStatus =
  | 'reserved'
  | 'expired'
  | 'demo_allocated'
  | 'live_allocated'
  | 'failed_recoverable'
  | 'recovered_released'
  | 'cancelled_before_activation';

export interface VirtualNumberReservationRecord {
  reservationId: string;
  orderId: string;
  resellerId: string;
  customerUid: string;
  isoCode: string;
  countryName: string;
  dialCode: string;
  serviceCode: VirtualNumberServiceCode;
  serviceLabel: string;
  numberType: VirtualNumberType;
  quantity: number;
  idempotencyKey: string;
  status: VirtualNumberReservationStatus;
  environment: 'sandbox' | 'live';
  isDemoData: boolean;
  liveAllocationExecuted: false;
  demoPreviewIdentifier: string;
  reservedAt: string;
  expiresAt: string;
  updatedAt: string;
  paymentReference: string;
  failureReason: string;
}

export interface VirtualNumberAvailabilityCheckResult {
  available: boolean;
  availabilityStatus: VirtualNumberAvailabilityStatus;
  isoCode: string;
  countryName: string;
  dialCode: string;
  serviceCode: VirtualNumberServiceCode;
  serviceLabel: string;
  numberType: VirtualNumberType;
  supplierCostKobo: number | null;
  suggestedSellingPriceKobo: number | null;
  isDemoData: boolean;
  liveSupplierConnected: boolean;
  statusReason: string;
  estimatedFulfilmentTime: string;
}

export interface VirtualNumberReservationOutcome {
  idempotent: boolean;
  reservation: VirtualNumberReservationRecord;
}

export class VirtualNumberSupplierError extends Error {
  statusCode: number;
  code: string;
  availabilityStatus?: VirtualNumberAvailabilityStatus;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    availabilityStatus?: VirtualNumberAvailabilityStatus,
  ) {
    super(message);
    this.name = 'VirtualNumberSupplierError';
    this.statusCode = statusCode;
    this.code = code;
    this.availabilityStatus = availabilityStatus;
  }
}

export interface VirtualNumberSupplierEnvConfig {
  provider: string;
  apiBaseUrl: string;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  liveEnabled: boolean;
  reservationTtlMs: number;
}

export function loadVirtualNumberSupplierConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): VirtualNumberSupplierEnvConfig {
  const provider = (env.VIRTUAL_NUMBERS_SUPPLIER_PROVIDER || 'sandbox_demo').trim();
  const apiBaseUrl = (env.VIRTUAL_NUMBERS_SUPPLIER_BASE_URL || '').trim();
  const hasApiKey = Boolean((env.VIRTUAL_NUMBERS_SUPPLIER_API_KEY || '').trim());
  const hasApiSecret = Boolean((env.VIRTUAL_NUMBERS_SUPPLIER_API_SECRET || '').trim());
  const liveRequested = (env.VIRTUAL_NUMBERS_LIVE_ENABLED || 'false').trim().toLowerCase() === 'true';
  const ttlRaw = Number(env.VIRTUAL_NUMBERS_RESERVATION_TTL_MS ?? 900_000);
  const reservationTtlMs = Number.isFinite(ttlRaw) && ttlRaw >= 30_000 ? Math.trunc(ttlRaw) : 900_000;

  return {
    provider,
    apiBaseUrl,
    hasApiKey,
    hasApiSecret,
    // Fail-closed: live allocation stays false unless explicitly requested AND credentials exist
    liveEnabled: liveRequested && hasApiKey && hasApiSecret && Boolean(apiBaseUrl),
    reservationTtlMs,
  };
}

export interface VirtualNumberSupplierAdapter {
  readonly adapterId: string;
  readonly isLiveSupplier: boolean;
  readonly environment: 'sandbox' | 'live';
  getCountryServices(params: {
    isoCode: string;
    planId: PlanId;
    markupPercent: number;
    priceOverrides?: Record<string, number>;
    includeSupplierCostForReseller: boolean;
  }): Promise<CountryAvailabilitySummary>;
  checkAvailability(params: {
    isoCode: string;
    serviceCode: VirtualNumberServiceCode;
    numberType?: VirtualNumberType;
  }): Promise<VirtualNumberAvailabilityCheckResult>;
  reserveForOrder(params: {
    orderId: string;
    resellerId: string;
    customerUid: string;
    isoCode: string;
    serviceCode: VirtualNumberServiceCode;
    numberType?: VirtualNumberType;
    quantity: number;
    idempotencyKey: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationOutcome>;
  handleReservationExpiry(params: {
    reservationId: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord>;
  handlePaymentStateTransition(params: {
    orderId: string;
    reservationId: string;
    paymentState: 'paid' | 'failed';
    paymentReference?: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord>;
  recoverFailedAllocation(params: {
    orderId: string;
    reservationId: string;
    reason: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord>;
  cancelBeforeLiveActivation(params: {
    orderId: string;
    reservationId: string;
    reason: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord>;
  getReservationById(reservationId: string): Promise<VirtualNumberReservationRecord | null>;
}

export class SandboxDemoVirtualNumberAdapter implements VirtualNumberSupplierAdapter {
  readonly adapterId = 'sandbox-demo-virtual-number-adapter';
  readonly isLiveSupplier = false;
  readonly environment = 'sandbox' as const;

  private readonly reservationTtlMs: number;
  private readonly nowFn: () => number;
  private readonly reservationsById = new Map<string, VirtualNumberReservationRecord>();
  private readonly reservationIdByIdempotency = new Map<string, string>();
  private readonly reservationIdByOrderId = new Map<string, string>();

  constructor(options: { reservationTtlMs?: number; nowFn?: () => number } = {}) {
    this.reservationTtlMs = options.reservationTtlMs ?? 900_000;
    this.nowFn = options.nowFn ?? (() => Date.now());
  }

  async getCountryServices(params: {
    isoCode: string;
    planId: PlanId;
    markupPercent: number;
    priceOverrides?: Record<string, number>;
    includeSupplierCostForReseller: boolean;
  }): Promise<CountryAvailabilitySummary> {
    const summary = resolveCountryAvailabilitySummary({
      isoCode: params.isoCode,
      planId: params.planId,
      markupPercent: params.markupPercent,
      priceOverrides: params.priceOverrides,
      includeSupplierCostForReseller: params.includeSupplierCostForReseller,
    });
    if (!summary) {
      throw new VirtualNumberSupplierError(
        404,
        'COUNTRY_NOT_FOUND',
        `Country "${params.isoCode}" was not found in the ISO Virtual Numbers directory.`,
      );
    }
    return summary;
  }

  async checkAvailability(params: {
    isoCode: string;
    serviceCode: VirtualNumberServiceCode;
    numberType?: VirtualNumberType;
  }): Promise<VirtualNumberAvailabilityCheckResult> {
    const summary = resolveCountryAvailabilitySummary({
      isoCode: params.isoCode,
      planId: 'pro',
      markupPercent: 50,
      includeSupplierCostForReseller: true,
    });
    if (!summary) {
      throw new VirtualNumberSupplierError(
        404,
        'COUNTRY_NOT_FOUND',
        `Country "${params.isoCode}" was not found in the ISO directory.`,
      );
    }

    const svc = summary.services.find((s) => s.serviceCode === params.serviceCode);
    if (!svc) {
      throw new VirtualNumberSupplierError(
        422,
        'SERVICE_NOT_SUPPORTED',
        `Service "${params.serviceCode}" is not configured.`,
        'unsupported',
      );
    }

    if (params.numberType && params.numberType !== svc.numberType) {
      return {
        available: false,
        availabilityStatus: 'unsupported',
        isoCode: summary.country.isoCode,
        countryName: summary.country.countryName,
        dialCode: summary.country.dialCode,
        serviceCode: svc.serviceCode,
        serviceLabel: svc.serviceLabel,
        numberType: params.numberType,
        supplierCostKobo: null,
        suggestedSellingPriceKobo: null,
        isDemoData: svc.isDemoData,
        liveSupplierConnected: false,
        statusReason: `${summary.country.countryName} ${svc.serviceLabel} currently supports ${svc.numberTypeLabel} only, not "${params.numberType}".`,
        estimatedFulfilmentTime: 'Unsupported',
      };
    }

    const isAvail = svc.availabilityStatus === 'available' && svc.pricing !== null;
    return {
      available: isAvail,
      availabilityStatus: svc.availabilityStatus,
      isoCode: summary.country.isoCode,
      countryName: summary.country.countryName,
      dialCode: summary.country.dialCode,
      serviceCode: svc.serviceCode,
      serviceLabel: svc.serviceLabel,
      numberType: svc.numberType,
      supplierCostKobo: svc.pricing?.supplierCostKobo ?? null,
      suggestedSellingPriceKobo: svc.pricing?.resellerSellingPriceKobo ?? null,
      isDemoData: svc.isDemoData,
      liveSupplierConnected: false,
      statusReason: svc.statusReason,
      estimatedFulfilmentTime: svc.estimatedFulfilmentTime,
    };
  }

  async reserveForOrder(params: {
    orderId: string;
    resellerId: string;
    customerUid: string;
    isoCode: string;
    serviceCode: VirtualNumberServiceCode;
    numberType?: VirtualNumberType;
    quantity: number;
    idempotencyKey: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationOutcome> {
    const cleanIdem = params.idempotencyKey.trim();
    if (!cleanIdem) {
      throw new VirtualNumberSupplierError(
        400,
        'IDEMPOTENCY_KEY_REQUIRED',
        'A valid idempotency key is required for virtual number reservations.',
      );
    }

    // 1. Exact idempotent replay check
    const existingIdByKey = this.reservationIdByIdempotency.get(cleanIdem);
    if (existingIdByKey) {
      const existing = this.reservationsById.get(existingIdByKey);
      if (existing) {
        return { idempotent: true, reservation: existing };
      }
    }

    // 2. Duplicate order allocation prevention
    const existingIdByOrder = this.reservationIdByOrderId.get(params.orderId);
    if (existingIdByOrder) {
      const existing = this.reservationsById.get(existingIdByOrder);
      if (
        existing &&
        existing.status !== 'expired' &&
        existing.status !== 'failed_recoverable' &&
        existing.status !== 'recovered_released' &&
        existing.status !== 'cancelled_before_activation'
      ) {
        throw new VirtualNumberSupplierError(
          409,
          'DUPLICATE_ALLOCATION_BLOCKED',
          `Order ${params.orderId} already has an active sandbox reservation (${existing.reservationId}).`,
        );
      }
    }

    // 3. Enforce truthful server availability checks
    const avail = await this.checkAvailability({
      isoCode: params.isoCode,
      serviceCode: params.serviceCode,
      numberType: params.numberType,
    });

    if (!avail.available) {
      if (avail.availabilityStatus === 'supplier_integration_pending') {
        throw new VirtualNumberSupplierError(
          409,
          'SUPPLIER_INTEGRATION_PENDING',
          `${avail.countryName} (${avail.serviceLabel}) is awaiting an approved live supplier integration and cannot be checked out yet.`,
          avail.availabilityStatus,
        );
      }
      if (avail.availabilityStatus === 'temporarily_unavailable') {
        throw new VirtualNumberSupplierError(
          409,
          'SUPPLIER_UNAVAILABLE',
          `${avail.countryName} (${avail.serviceLabel}) is temporarily unavailable: ${avail.statusReason}`,
          avail.availabilityStatus,
        );
      }
      throw new VirtualNumberSupplierError(
        422,
        'COUNTRY_SERVICE_UNSUPPORTED',
        `${avail.countryName} (${avail.serviceLabel}) is not supported for this number type.`,
        avail.availabilityStatus,
      );
    }

    const nowMs = params.nowMs ?? this.nowFn();
    const nowIso = new Date(nowMs).toISOString();
    const expiresIso = new Date(nowMs + this.reservationTtlMs).toISOString();
    const reservationId = `vnres_${nowMs.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const demoSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();

    const reservation: VirtualNumberReservationRecord = {
      reservationId,
      orderId: params.orderId,
      resellerId: params.resellerId,
      customerUid: params.customerUid,
      isoCode: avail.isoCode,
      countryName: avail.countryName,
      dialCode: avail.dialCode,
      serviceCode: avail.serviceCode,
      serviceLabel: avail.serviceLabel,
      numberType: avail.numberType,
      quantity: Math.max(1, Math.trunc(params.quantity)),
      idempotencyKey: cleanIdem,
      status: 'reserved',
      environment: 'sandbox',
      isDemoData: true,
      liveAllocationExecuted: false,
      demoPreviewIdentifier: `DEMO-SANDBOX-${avail.isoCode}-${demoSuffix}`,
      reservedAt: nowIso,
      expiresAt: expiresIso,
      updatedAt: nowIso,
      paymentReference: '',
      failureReason: '',
    };

    this.reservationsById.set(reservationId, reservation);
    this.reservationIdByIdempotency.set(cleanIdem, reservationId);
    this.reservationIdByOrderId.set(params.orderId, reservationId);

    return { idempotent: false, reservation };
  }

  async handleReservationExpiry(params: {
    reservationId: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord> {
    const existing = this.reservationsById.get(params.reservationId);
    if (!existing) {
      throw new VirtualNumberSupplierError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    const nowMs = params.nowMs ?? this.nowFn();
    const expiresMs = Date.parse(existing.expiresAt);
    if (existing.status === 'reserved' && Number.isFinite(expiresMs) && nowMs > expiresMs) {
      const updated: VirtualNumberReservationRecord = {
        ...existing,
        status: 'expired',
        updatedAt: new Date(nowMs).toISOString(),
        failureReason: 'Sandbox reservation hold expired prior to payment confirmation.',
      };
      this.reservationsById.set(existing.reservationId, updated);
      return updated;
    }
    return existing;
  }

  async handlePaymentStateTransition(params: {
    orderId: string;
    reservationId: string;
    paymentState: 'paid' | 'failed';
    paymentReference?: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord> {
    const checked = await this.handleReservationExpiry({
      reservationId: params.reservationId,
      nowMs: params.nowMs,
    });
    if (checked.orderId !== params.orderId) {
      throw new VirtualNumberSupplierError(
        409,
        'RESERVATION_ORDER_MISMATCH',
        'Reservation does not belong to this order.',
      );
    }

    const nowIso = new Date(params.nowMs ?? this.nowFn()).toISOString();
    if (checked.status === 'demo_allocated' && params.paymentState === 'paid') {
      return checked;
    }
    if (checked.status === 'expired') {
      throw new VirtualNumberSupplierError(
        409,
        'RESERVATION_EXPIRED',
        'Sandbox virtual number reservation expired before payment completed. Please re-verify availability.',
      );
    }
    if (checked.status === 'cancelled_before_activation') {
      throw new VirtualNumberSupplierError(
        409,
        'RESERVATION_CANCELLED',
        'Reservation was cancelled prior to activation.',
      );
    }

    if (params.paymentState === 'failed') {
      const failed: VirtualNumberReservationRecord = {
        ...checked,
        status: 'failed_recoverable',
        updatedAt: nowIso,
        failureReason: 'Order payment failed; reservation released for safe retry or cancellation.',
      };
      this.reservationsById.set(checked.reservationId, failed);
      return failed;
    }

    if (checked.status !== 'reserved') {
      throw new VirtualNumberSupplierError(
        409,
        'INVALID_RESERVATION_STATE',
        `Cannot transition reservation from "${checked.status}" to demo_allocated.`,
      );
    }

    // Never fabricates live carrier activation: strictly sandbox demo allocation state
    const allocated: VirtualNumberReservationRecord = {
      ...checked,
      status: 'demo_allocated',
      liveAllocationExecuted: false,
      paymentReference: params.paymentReference || checked.paymentReference,
      updatedAt: nowIso,
    };
    this.reservationsById.set(checked.reservationId, allocated);
    return allocated;
  }

  async recoverFailedAllocation(params: {
    orderId: string;
    reservationId: string;
    reason: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord> {
    const existing = this.reservationsById.get(params.reservationId);
    if (!existing || existing.orderId !== params.orderId) {
      throw new VirtualNumberSupplierError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    if (existing.status === 'live_allocated') {
      throw new VirtualNumberSupplierError(
        409,
        'LIVE_ALLOCATION_ACTIVE',
        'Cannot run failed-allocation recovery on an already live-activated number.',
      );
    }
    const nowIso = new Date(params.nowMs ?? this.nowFn()).toISOString();
    const recovered: VirtualNumberReservationRecord = {
      ...existing,
      status: 'recovered_released',
      failureReason: params.reason || 'Released after failed sandbox allocation recovery.',
      updatedAt: nowIso,
    };
    this.reservationsById.set(existing.reservationId, recovered);
    return recovered;
  }

  async cancelBeforeLiveActivation(params: {
    orderId: string;
    reservationId: string;
    reason: string;
    nowMs?: number;
  }): Promise<VirtualNumberReservationRecord> {
    const existing = this.reservationsById.get(params.reservationId);
    if (!existing || existing.orderId !== params.orderId) {
      throw new VirtualNumberSupplierError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found.');
    }
    if (existing.status === 'live_allocated') {
      throw new VirtualNumberSupplierError(
        409,
        'CANNOT_CANCEL_LIVE_ACTIVATION',
        'Live supplier activation already executed; cancellation is blocked.',
      );
    }
    const nowIso = new Date(params.nowMs ?? this.nowFn()).toISOString();
    const cancelled: VirtualNumberReservationRecord = {
      ...existing,
      status: 'cancelled_before_activation',
      failureReason: params.reason || 'Cancelled safely prior to live supplier activation.',
      updatedAt: nowIso,
    };
    this.reservationsById.set(existing.reservationId, cancelled);
    return cancelled;
  }

  async getReservationById(reservationId: string): Promise<VirtualNumberReservationRecord | null> {
    return this.reservationsById.get(reservationId) ?? null;
  }
}

export function createVirtualNumberSupplierAdapter(
  env: Record<string, string | undefined> = process.env,
): VirtualNumberSupplierAdapter {
  const config = loadVirtualNumberSupplierConfigFromEnv(env);
  if (config.liveEnabled) {
    // Safety fail-closed guard: refuse to silently pretend live activation without an explicit registered live adapter
    throw new VirtualNumberSupplierError(
      503,
      'LIVE_SUPPLIER_NOT_IMPLEMENTED',
      `Live supplier adapter "${config.provider}" requires explicit approval and provisioning before activation.`,
    );
  }
  return new SandboxDemoVirtualNumberAdapter({
    reservationTtlMs: config.reservationTtlMs,
  });
}
