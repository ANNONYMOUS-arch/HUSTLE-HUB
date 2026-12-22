import { computeResellerPriceKobo, DEFAULT_PLATFORM_FEE_BPS } from './catalog.ts';
import { estimatePaystackGatewayFeeKobo } from './orders.ts';
import {
  VIRTUAL_NUMBER_COUNTRIES,
  type VirtualNumberCountryRef,
  type VirtualNumberRegion,
} from '../data/virtualNumberCountries.ts';
import type { PlanId } from '../data/pricing.ts';

export type VirtualNumberAvailabilityStatus =
  | 'available'
  | 'temporarily_unavailable'
  | 'unsupported'
  | 'supplier_integration_pending';

export type VirtualNumberType = 'local' | 'mobile' | 'toll_free' | 'otp_verification';

export type VirtualNumberServiceCode =
  | 'whatsapp_business'
  | 'telegram'
  | 'sms_verification'
  | 'voice_business'
  | 'ecommerce_otp';

export interface VirtualNumberServiceDefinition {
  serviceCode: VirtualNumberServiceCode;
  label: string;
  description: string;
  defaultNumberType: VirtualNumberType;
}

export const VIRTUAL_NUMBER_SERVICES: ReadonlyArray<VirtualNumberServiceDefinition> = [
  {
    serviceCode: 'whatsapp_business',
    label: 'WhatsApp Business Line',
    description: 'Dedicated commercial line for verified WhatsApp Business communication.',
    defaultNumberType: 'local',
  },
  {
    serviceCode: 'sms_verification',
    label: 'SMS Verification Line',
    description: 'Inbound SMS routing for authorised business account onboarding.',
    defaultNumberType: 'mobile',
  },
  {
    serviceCode: 'voice_business',
    label: 'Cloud Voice Routing Line',
    description: 'Regional customer-support forwarding number with call routing.',
    defaultNumberType: 'local',
  },
  {
    serviceCode: 'telegram',
    label: 'Telegram Business Verification',
    description: 'Dedicated business messaging activation corridor where supported.',
    defaultNumberType: 'mobile',
  },
  {
    serviceCode: 'ecommerce_otp',
    label: 'Merchant Marketplace OTP',
    description: 'Storefront seller & logistics dispatch SMS verification line.',
    defaultNumberType: 'otp_verification',
  },
];

export const VIRTUAL_NUMBER_TYPE_LABELS: Record<VirtualNumberType, string> = {
  local: 'Local DID',
  mobile: 'Mobile',
  toll_free: 'Toll-Free',
  otp_verification: 'OTP Route',
};

export interface SeedDemoCorridorOption {
  isoCode: string;
  serviceCode: VirtualNumberServiceCode;
  numberType: VirtualNumberType;
  availabilityStatus: VirtualNumberAvailabilityStatus;
  statusReason: string;
  supplierCostKobo: number | null;
  suggestedSellingPriceKobo: number | null;
  isDemoData: boolean;
  estimatedFulfilmentTime: string;
}

interface CorridorServiceRule {
  availabilityStatus: VirtualNumberAvailabilityStatus;
  numberType: VirtualNumberType;
  statusReason: string;
  supplierCostKobo: number | null;
  suggestedSellingPriceKobo: number | null;
  eta: string;
}

// Seeded demo sandbox pricing & per-service availability strictly for the 10 demo seed corridors.
// Intentionally models mixed statuses (available, temporarily_unavailable, unsupported) so UI & backend
// prove country+service matrix accuracy without pretending every service works in every country.
const DEMO_CORRIDOR_MATRIX: Record<
  string,
  Partial<Record<VirtualNumberServiceCode, CorridorServiceRule>>
> = {
  US: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox corridor active (instant test allocation)',
      supplierCostKobo: 520_000,
      suggestedSellingPriceKobo: 780_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox corridor active',
      supplierCostKobo: 480_000,
      suggestedSellingPriceKobo: 720_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'toll_free',
      statusReason: 'Demo sandbox toll-free corridor active',
      supplierCostKobo: 700_000,
      suggestedSellingPriceKobo: 1_050_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox corridor active',
      supplierCostKobo: 500_000,
      suggestedSellingPriceKobo: 750_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox OTP corridor active',
      supplierCostKobo: 460_000,
      suggestedSellingPriceKobo: 700_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  GB: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox UK London/Manchester corridor active',
      supplierCostKobo: 610_000,
      suggestedSellingPriceKobo: 920_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox UK mobile corridor active',
      supplierCostKobo: 640_000,
      suggestedSellingPriceKobo: 960_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox UK voice line active',
      supplierCostKobo: 680_000,
      suggestedSellingPriceKobo: 1_020_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'temporarily_unavailable',
      numberType: 'mobile',
      statusReason: 'UK mobile pool temporarily depleted in sandbox replenishment test',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unavailable',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox UK OTP line active',
      supplierCostKobo: 590_000,
      suggestedSellingPriceKobo: 890_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  CA: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox Canada corridor active',
      supplierCostKobo: 540_000,
      suggestedSellingPriceKobo: 810_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Canada corridor active',
      supplierCostKobo: 530_000,
      suggestedSellingPriceKobo: 800_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'toll_free',
      statusReason: 'Demo sandbox Canada toll-free corridor active',
      supplierCostKobo: 720_000,
      suggestedSellingPriceKobo: 1_080_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'unsupported',
      numberType: 'mobile',
      statusReason: 'Telegram verification unsupported on current Canadian local DID demo route',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unsupported',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox Canada OTP corridor active',
      supplierCostKobo: 510_000,
      suggestedSellingPriceKobo: 770_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  NG: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Lagos (+234) business line active',
      supplierCostKobo: 420_000,
      suggestedSellingPriceKobo: 650_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Nigeria SMS route active',
      supplierCostKobo: 400_000,
      suggestedSellingPriceKobo: 620_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox Nigeria customer desk DID active',
      supplierCostKobo: 490_000,
      suggestedSellingPriceKobo: 740_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'temporarily_unavailable',
      numberType: 'mobile',
      statusReason: 'Temporarily unavailable pending carrier DND filter refresh',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unavailable',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox merchant OTP corridor active',
      supplierCostKobo: 390_000,
      suggestedSellingPriceKobo: 600_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  KE: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Kenya (+254) business line active',
      supplierCostKobo: 470_000,
      suggestedSellingPriceKobo: 710_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Kenya SMS verification active',
      supplierCostKobo: 460_000,
      suggestedSellingPriceKobo: 690_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'unsupported',
      numberType: 'local',
      statusReason: 'Inbound voice routing unsupported on demo Kenyan corridor',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unsupported',
    },
    telegram: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Kenya corridor active',
      supplierCostKobo: 480_000,
      suggestedSellingPriceKobo: 720_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox Kenya OTP line active',
      supplierCostKobo: 450_000,
      suggestedSellingPriceKobo: 680_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  ZA: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox South Africa (+27) corridor active',
      supplierCostKobo: 580_000,
      suggestedSellingPriceKobo: 870_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox South Africa SMS route active',
      supplierCostKobo: 560_000,
      suggestedSellingPriceKobo: 840_000,
      eta: 'Within 3 minutes (Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox South Africa voice DID active',
      supplierCostKobo: 630_000,
      suggestedSellingPriceKobo: 950_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'unsupported',
      numberType: 'mobile',
      statusReason: 'Unsupported on South Africa local DID demo route',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unsupported',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox South Africa OTP corridor active',
      supplierCostKobo: 540_000,
      suggestedSellingPriceKobo: 810_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  DE: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox Germany (+49) business corridor active',
      supplierCostKobo: 690_000,
      suggestedSellingPriceKobo: 1_040_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'temporarily_unavailable',
      numberType: 'mobile',
      statusReason: 'German mobile SMS pool temporarily offline in sandbox test',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unavailable',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox Germany voice line active',
      supplierCostKobo: 740_000,
      suggestedSellingPriceKobo: 1_110_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox Germany corridor active',
      supplierCostKobo: 710_000,
      suggestedSellingPriceKobo: 1_070_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox Germany OTP corridor active',
      supplierCostKobo: 670_000,
      suggestedSellingPriceKobo: 1_010_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  FR: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox France (+33) corridor active',
      supplierCostKobo: 680_000,
      suggestedSellingPriceKobo: 1_020_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox France SMS verification active',
      supplierCostKobo: 700_000,
      suggestedSellingPriceKobo: 1_050_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox France voice routing active',
      supplierCostKobo: 730_000,
      suggestedSellingPriceKobo: 1_100_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'unsupported',
      numberType: 'mobile',
      statusReason: 'Telegram verification unsupported on French fixed DID demo allocation',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unsupported',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox France OTP corridor active',
      supplierCostKobo: 660_000,
      suggestedSellingPriceKobo: 990_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  IN: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox India (+91) business corridor active',
      supplierCostKobo: 440_000,
      suggestedSellingPriceKobo: 660_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox India DLT SMS template route active',
      supplierCostKobo: 430_000,
      suggestedSellingPriceKobo: 650_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    voice_business: {
      availabilityStatus: 'temporarily_unavailable',
      numberType: 'toll_free',
      statusReason: 'India toll-free voice capacity temporarily paused in sandbox test',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unavailable',
    },
    telegram: {
      availabilityStatus: 'available',
      numberType: 'mobile',
      statusReason: 'Demo sandbox India corridor active',
      supplierCostKobo: 450_000,
      suggestedSellingPriceKobo: 680_000,
      eta: 'Within 2 minutes (Sandbox)',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox India OTP corridor active',
      supplierCostKobo: 410_000,
      suggestedSellingPriceKobo: 620_000,
      eta: 'Instant (< 1 minute, Sandbox)',
    },
  },
  AE: {
    whatsapp_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox UAE (+971) Dubai corridor active',
      supplierCostKobo: 920_000,
      suggestedSellingPriceKobo: 1_380_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    sms_verification: {
      availabilityStatus: 'temporarily_unavailable',
      numberType: 'otp_verification',
      statusReason: 'UAE commercial SMS registration temporarily paused in sandbox',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unavailable',
    },
    voice_business: {
      availabilityStatus: 'available',
      numberType: 'local',
      statusReason: 'Demo sandbox UAE voice business DID active',
      supplierCostKobo: 950_000,
      suggestedSellingPriceKobo: 1_430_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
    telegram: {
      availabilityStatus: 'unsupported',
      numberType: 'mobile',
      statusReason: 'Unsupported for UAE demo sandbox numbers',
      supplierCostKobo: null,
      suggestedSellingPriceKobo: null,
      eta: 'Unsupported',
    },
    ecommerce_otp: {
      availabilityStatus: 'available',
      numberType: 'otp_verification',
      statusReason: 'Demo sandbox UAE merchant OTP corridor active',
      supplierCostKobo: 880_000,
      suggestedSellingPriceKobo: 1_320_000,
      eta: 'Within 5 minutes (Sandbox)',
    },
  },
};

export interface VirtualNumberOptionPricingBreakdown {
  currency: 'NGN';
  /** Present ONLY on authorised reseller views; strictly null/omitted on public/customer views */
  supplierCostKobo: number | null;
  resellerSellingPriceKobo: number;
  platformFeeKobo: number;
  gatewayFeeKobo: number;
  gatewayFeeEstimated: true;
  totalFeesKobo: number;
  expectedResellerMarginKobo: number | null;
  marginPercent: number | null;
  isCheckoutViable: boolean;
}

export interface VirtualNumberServiceOptionView {
  serviceCode: VirtualNumberServiceCode;
  serviceLabel: string;
  description: string;
  numberType: VirtualNumberType;
  numberTypeLabel: string;
  availabilityStatus: VirtualNumberAvailabilityStatus;
  statusReason: string;
  isDemoData: boolean;
  estimatedFulfilmentTime: string;
  pricing: VirtualNumberOptionPricingBreakdown | null;
}

export interface VirtualNumberCountryDirectoryItem extends VirtualNumberCountryRef {
  overallAvailability: VirtualNumberAvailabilityStatus;
  availableServicesCount: number;
  supportedNumberTypes: VirtualNumberType[];
  isDemoData: boolean;
  startingSellingPriceKobo: number | null;
  startingSupplierCostKobo: number | null;
}

export interface CountryAvailabilitySummary {
  country: VirtualNumberCountryRef;
  overallAvailability: VirtualNumberAvailabilityStatus;
  isDemoData: boolean;
  supplierNotice: string;
  services: VirtualNumberServiceOptionView[];
}

export function getVirtualNumberCountryByIso(isoCode: string): VirtualNumberCountryRef | null {
  const norm = isoCode.trim().toUpperCase();
  return VIRTUAL_NUMBER_COUNTRIES.find((c) => c.isoCode === norm) ?? null;
}

export function computeVirtualNumberPricingBreakdown(params: {
  supplierCostKobo: number | null;
  suggestedSellingPriceKobo: number | null;
  planId: PlanId;
  markupPercent: number;
  overrideNaira?: number;
  includeSupplierCostForReseller: boolean;
  platformFeeRateBps?: number;
}): VirtualNumberOptionPricingBreakdown | null {
  if (params.supplierCostKobo === null || params.supplierCostKobo <= 0) {
    return null;
  }

  const resellerSellingPriceKobo = computeResellerPriceKobo({
    supplierCostKobo: params.supplierCostKobo,
    markupPercent: params.markupPercent,
    planId: params.planId,
    overrideNaira: params.overrideNaira,
  });
  const bps = params.platformFeeRateBps ?? DEFAULT_PLATFORM_FEE_BPS;
  const platformFeeKobo = Math.round((resellerSellingPriceKobo * bps) / 10000);
  const gatewayFeeKobo = estimatePaystackGatewayFeeKobo(resellerSellingPriceKobo);
  const totalFeesKobo = platformFeeKobo + gatewayFeeKobo;
  const expectedResellerMarginKobo =
    resellerSellingPriceKobo - params.supplierCostKobo - totalFeesKobo;
  const isCheckoutViable = expectedResellerMarginKobo >= 0;

  return {
    currency: 'NGN',
    supplierCostKobo: params.includeSupplierCostForReseller ? params.supplierCostKobo : null,
    resellerSellingPriceKobo,
    platformFeeKobo,
    gatewayFeeKobo,
    gatewayFeeEstimated: true,
    totalFeesKobo,
    expectedResellerMarginKobo: params.includeSupplierCostForReseller
      ? expectedResellerMarginKobo
      : null,
    marginPercent:
      params.includeSupplierCostForReseller && resellerSellingPriceKobo > 0
        ? Math.round((expectedResellerMarginKobo / resellerSellingPriceKobo) * 1000) / 10
        : null,
    isCheckoutViable,
  };
}

export function resolveCountryAvailabilitySummary(params: {
  isoCode: string;
  planId?: PlanId;
  markupPercent?: number;
  priceOverrides?: Record<string, number>;
  includeSupplierCostForReseller: boolean;
  approvedOverrides?: Array<{
    serviceCode: VirtualNumberServiceCode;
    numberType: VirtualNumberType;
    availabilityStatus: VirtualNumberAvailabilityStatus;
    supplierCostKobo: number;
    suggestedSellingPriceKobo: number;
    isDemoData: boolean;
    estimatedFulfilmentTime: string;
    statusReason?: string;
  }>;
}): CountryAvailabilitySummary | null {
  const country = getVirtualNumberCountryByIso(params.isoCode);
  if (!country) return null;

  const planId = params.planId ?? 'starter';
  const markupPercent = params.markupPercent ?? 50;
  const overrides = params.priceOverrides ?? {};
  const corridorMatrix = DEMO_CORRIDOR_MATRIX[country.isoCode];
  const approvedMap = new Map(
    (params.approvedOverrides ?? []).map((o) => [`${o.serviceCode}:${o.numberType}`, o]),
  );

  const services: VirtualNumberServiceOptionView[] = VIRTUAL_NUMBER_SERVICES.map((svc) => {
    const seeded = corridorMatrix?.[svc.serviceCode];
    const overrideKey = `${svc.serviceCode}:${seeded?.numberType ?? svc.defaultNumberType}`;
    const approved = approvedMap.get(overrideKey);

    if (approved) {
      const overridePriceNaira = overrides[`vn:${country.isoCode}:${svc.serviceCode}`];
      return {
        serviceCode: svc.serviceCode,
        serviceLabel: svc.label,
        description: svc.description,
        numberType: approved.numberType,
        numberTypeLabel: VIRTUAL_NUMBER_TYPE_LABELS[approved.numberType],
        availabilityStatus: approved.availabilityStatus,
        statusReason: approved.statusReason || 'Admin-approved supplier offering',
        isDemoData: approved.isDemoData,
        estimatedFulfilmentTime: approved.estimatedFulfilmentTime,
        pricing: computeVirtualNumberPricingBreakdown({
          supplierCostKobo: approved.supplierCostKobo,
          suggestedSellingPriceKobo: approved.suggestedSellingPriceKobo,
          planId,
          markupPercent,
          overrideNaira: overridePriceNaira,
          includeSupplierCostForReseller: params.includeSupplierCostForReseller,
        }),
      };
    }

    if (seeded) {
      const overridePriceNaira = overrides[`vn:${country.isoCode}:${svc.serviceCode}`];
      return {
        serviceCode: svc.serviceCode,
        serviceLabel: svc.label,
        description: svc.description,
        numberType: seeded.numberType,
        numberTypeLabel: VIRTUAL_NUMBER_TYPE_LABELS[seeded.numberType],
        availabilityStatus: seeded.availabilityStatus,
        statusReason: seeded.statusReason,
        isDemoData: true,
        estimatedFulfilmentTime: seeded.eta,
        pricing:
          seeded.availabilityStatus === 'available'
            ? computeVirtualNumberPricingBreakdown({
                supplierCostKobo: seeded.supplierCostKobo,
                suggestedSellingPriceKobo: seeded.suggestedSellingPriceKobo,
                planId,
                markupPercent,
                overrideNaira: overridePriceNaira,
                includeSupplierCostForReseller: params.includeSupplierCostForReseller,
              })
            : null,
      };
    }

    return {
      serviceCode: svc.serviceCode,
      serviceLabel: svc.label,
      description: svc.description,
      numberType: svc.defaultNumberType,
      numberTypeLabel: VIRTUAL_NUMBER_TYPE_LABELS[svc.defaultNumberType],
      availabilityStatus: 'supplier_integration_pending',
      statusReason: `${country.countryName} awaits an approved live supplier integration. Availability and pricing are not invented.`,
      isDemoData: false,
      estimatedFulfilmentTime: 'Integration pending',
      pricing: null,
    };
  });

  const hasAvailable = services.some((s) => s.availabilityStatus === 'available');
  const hasTempUnavail = services.some((s) => s.availabilityStatus === 'temporarily_unavailable');
  const overallAvailability: VirtualNumberAvailabilityStatus = hasAvailable
    ? 'available'
    : hasTempUnavail
      ? 'temporarily_unavailable'
      : country.isDemoSeedCorridor
        ? 'unsupported'
        : 'supplier_integration_pending';

  const anyLive = services.some((s) => s.availabilityStatus === 'available' && !s.isDemoData);
  const supplierNotice = !country.isDemoSeedCorridor && !anyLive
    ? `${country.countryName} is listed in the ISO directory, but live supplier availability and wholesale pricing remain pending integration.`
    : 'Demo sandbox corridor only — no real telephone numbers or live carrier provisioning are executed without an approved live supplier adapter.';

  return {
    country,
    overallAvailability,
    isDemoData: !anyLive && country.isDemoSeedCorridor,
    supplierNotice,
    services,
  };
}

export function buildVirtualNumberDirectoryList(params: {
  planId?: PlanId;
  markupPercent?: number;
  priceOverrides?: Record<string, number>;
  includeSupplierCostForReseller: boolean;
} = { includeSupplierCostForReseller: false }): VirtualNumberCountryDirectoryItem[] {
  return VIRTUAL_NUMBER_COUNTRIES.map((country) => {
    const summary = resolveCountryAvailabilitySummary({
      isoCode: country.isoCode,
      planId: params.planId,
      markupPercent: params.markupPercent,
      priceOverrides: params.priceOverrides,
      includeSupplierCostForReseller: params.includeSupplierCostForReseller,
    })!;

    const availableSvcs = summary.services.filter((s) => s.availabilityStatus === 'available');
    const types = Array.from(
      new Set(summary.services.map((s) => s.numberType)),
    ) as VirtualNumberType[];
    const startingSell = availableSvcs.reduce<number | null>((min, s) => {
      if (!s.pricing) return min;
      return min === null ? s.pricing.resellerSellingPriceKobo : Math.min(min, s.pricing.resellerSellingPriceKobo);
    }, null);
    const startingCost = params.includeSupplierCostForReseller
      ? availableSvcs.reduce<number | null>((min, s) => {
          if (!s.pricing || s.pricing.supplierCostKobo === null) return min;
          return min === null
            ? s.pricing.supplierCostKobo
            : Math.min(min, s.pricing.supplierCostKobo);
        }, null)
      : null;

    return {
      ...country,
      overallAvailability: summary.overallAvailability,
      availableServicesCount: availableSvcs.length,
      supportedNumberTypes: types,
      isDemoData: summary.isDemoData,
      startingSellingPriceKobo: startingSell,
      startingSupplierCostKobo: startingCost,
    };
  });
}

export interface VirtualNumberFilterQuery {
  search?: string;
  region?: VirtualNumberRegion | 'All';
  letter?: string;
  availability?: VirtualNumberAvailabilityStatus | 'all';
  popularOnly?: boolean;
  sortBy?: 'popular' | 'az';
  page?: number;
  pageSize?: number;
}

export interface PaginatedVirtualNumberCountriesResult {
  items: VirtualNumberCountryDirectoryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function filterAndPaginateVirtualNumberCountries(
  directory: VirtualNumberCountryDirectoryItem[],
  query: VirtualNumberFilterQuery = {},
): PaginatedVirtualNumberCountriesResult {
  const rawSearch = (query.search ?? '').trim().toLowerCase();
  const normalizedDialSearch = rawSearch.replace(/^\+/, '');
  const region = query.region && query.region !== 'All' ? query.region : null;
  const letter = (query.letter ?? '').trim().toUpperCase();
  const availability =
    query.availability && query.availability !== 'all' ? query.availability : null;
  const popularOnly = Boolean(query.popularOnly);
  const sortBy = query.sortBy ?? 'popular';
  const pageSize = Math.max(1, Math.min(48, Math.trunc(query.pageSize ?? 24)));

  const filtered = directory.filter((item) => {
    if (region && item.region !== region) return false;
    if (letter && letter !== 'ALL' && !item.countryName.toUpperCase().startsWith(letter)) {
      return false;
    }
    if (availability && item.overallAvailability !== availability) return false;
    if (popularOnly && item.popularRank >= 999) return false;
    if (rawSearch) {
      const nameMatch = item.countryName.toLowerCase().includes(rawSearch);
      const isoMatch = item.isoCode.toLowerCase().includes(rawSearch);
      const dialDigits = item.dialCode.replace(/^\+/, '');
      const dialMatch =
        item.dialCode.toLowerCase().includes(rawSearch) ||
        (normalizedDialSearch.length > 0 && dialDigits.includes(normalizedDialSearch));
      if (!nameMatch && !isoMatch && !dialMatch) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'popular') {
      if (a.popularRank !== b.popularRank) return a.popularRank - b.popularRank;
    }
    return a.countryName.localeCompare(b.countryName);
  });

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.trunc(query.page ?? 1)));
  const startIdx = (safePage - 1) * pageSize;

  return {
    items: sorted.slice(startIdx, startIdx + pageSize),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  };
}
