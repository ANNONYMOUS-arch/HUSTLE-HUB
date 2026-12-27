import type {
  CatalogProductStatus,
  FulfilmentMethod,
  ProductAvailability,
  SubscriptionEligibility,
  SupplierApprovalStatus,
} from './catalog.ts';
import { isCategoryDeferred } from './catalog.ts';
import type { AdminActivityLogItem } from './adminAnalytics.ts';
import type {
  VirtualNumberAvailabilityStatus,
  VirtualNumberServiceCode,
  VirtualNumberType,
} from './virtualNumbers.ts';

export interface AdminSupplierRow {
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
  suspensionBarrierActive: boolean;
  suspensionBarrierReason: string;
  suspensionOperationId: string;
  submittedProductCount: number;
  activeProductCount: number;
  pendingProductCount: number;
  draftProductCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSuppliersListResponse {
  items: AdminSupplierRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  environment: 'sandbox';
  scanCapPerCollection: number;
}

export interface AdminSupplierActivityItem {
  activityId: string;
  supplierId: string;
  actorUid: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface AdminProductSellabilityReason {
  code:
    | 'category_deferred'
    | 'supplier_suspended'
    | 'supplier_not_approved'
    | 'supplier_missing'
    | 'status_not_active'
    | 'out_of_stock'
    | 'demo_reference_only';
  label: string;
}

export type AdminProductSource = 'firestore' | 'demo_catalog';

export interface AdminProductRow {
  productId: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  supplierId: string;
  supplierDisplayName: string;
  owningSupplierStatus: SupplierApprovalStatus | 'demo' | 'missing';
  suspensionBarrierActive: boolean;
  supplierCostKobo: number;
  suggestedSellingPriceKobo: number;
  platformFeeRateBps: number;
  availability: ProductAvailability;
  subscriptionEligibility: SubscriptionEligibility;
  fulfilmentMethod: FulfilmentMethod;
  estimatedFulfilmentTime: string;
  status: CatalogProductStatus;
  isDemoData: boolean;
  source: AdminProductSource;
  deferredCategory: boolean;
  sellable: boolean;
  unavailableReasons: AdminProductSellabilityReason[];
  reviewNotes: string;
  reviewedByAdminUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSupplierDetailResponse {
  environment: 'sandbox';
  supplier: AdminSupplierRow;
  suspensionBarrier: {
    active: boolean;
    suspendedAt: string;
    reason: string;
    operationId: string;
    deactivationComplete: boolean | null;
  } | null;
  submittedProducts: AdminProductRow[];
  activityHistory: AdminSupplierActivityItem[];
  truncatedSources: string[];
}

export interface AdminProductsListResponse {
  items: AdminProductRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  environment: 'sandbox';
  scanCapPerCollection: number;
  facets: {
    categories: string[];
    suppliers: Array<{ supplierId: string; displayName: string }>;
  };
}

export interface AdminProductDetailResponse {
  environment: 'sandbox';
  product: AdminProductRow;
  owningSupplier: {
    supplierId: string;
    businessName: string;
    approvalStatus: SupplierApprovalStatus;
    suspensionBarrierActive: boolean;
  } | null;
  auditHistory: AdminActivityLogItem[];
  canApprove: boolean;
  canReject: boolean;
  approvalBlockReason: string;
}

export interface AdminVirtualNumberOfferingRow {
  offeringId: string;
  supplierId: string;
  supplierDisplayName: string;
  isoCode: string;
  countryName: string;
  serviceCode: VirtualNumberServiceCode | string;
  numberType: VirtualNumberType | string;
  availabilityStatus: VirtualNumberAvailabilityStatus | string;
  supplierCostKobo: number;
  suggestedSellingPriceKobo: number;
  estimatedFulfilmentTime: string;
  isDemoData: boolean;
  status: 'pending_approval' | 'active' | 'rejected' | string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminVirtualNumberOfferingsResponse {
  items: AdminVirtualNumberOfferingRow[];
  nextCursor: string | null;
  totalMatched: number;
  pageSize: number;
  truncated: boolean;
  truncatedSources: string[];
  environment: 'sandbox';
  scanCapPerCollection: number;
  referenceSummary: {
    totalReferenceCountries: number;
    demoSeedCorridorCount: number;
    pendingIntegrationCountryCount: number;
    note: string;
  };
  moderationSupport: {
    readSupported: true;
    writeWorkflowSupported: false;
    gapNote: string;
  };
}

export function evaluateAdminProductSellability(params: {
  category: string;
  status: CatalogProductStatus;
  availability: ProductAvailability;
  isDemoData: boolean;
  source: AdminProductSource;
  owningSupplierStatus: SupplierApprovalStatus | 'demo' | 'missing';
  suspensionBarrierActive: boolean;
}): {
  deferredCategory: boolean;
  sellable: boolean;
  unavailableReasons: AdminProductSellabilityReason[];
} {
  const deferredCategory = isCategoryDeferred(params.category);
  const reasons: AdminProductSellabilityReason[] = [];

  if (deferredCategory) {
    reasons.push({
      code: 'category_deferred',
      label: 'Category deferred — unavailable for sale',
    });
  }

  if (params.source === 'firestore') {
    if (params.suspensionBarrierActive || params.owningSupplierStatus === 'suspended') {
      reasons.push({
        code: 'supplier_suspended',
        label: 'Owning supplier is suspended',
      });
    } else if (params.owningSupplierStatus === 'missing') {
      reasons.push({
        code: 'supplier_missing',
        label: 'Owning supplier record not found',
      });
    } else if (params.owningSupplierStatus !== 'approved') {
      reasons.push({
        code: 'supplier_not_approved',
        label: `Owning supplier is ${params.owningSupplierStatus.replace(/_/g, ' ')}`,
      });
    }
  }

  if (params.status !== 'active') {
    reasons.push({
      code: 'status_not_active',
      label: `Listing status is ${params.status.replace(/_/g, ' ')}`,
    });
  }

  if (params.availability === 'out_of_stock') {
    reasons.push({
      code: 'out_of_stock',
      label: 'Out of stock',
    });
  }

  if (params.isDemoData) {
    reasons.push({
      code: 'demo_reference_only',
      label: 'Demo reference data — awaiting live supplier integration',
    });
  }

  // Only non-deferred, active, in-stock/low-stock listings from approved non-suspended suppliers are sellable.
  const hardBlocked = reasons.some((r) => r.code !== 'demo_reference_only');
  return {
    deferredCategory,
    sellable: !hardBlocked,
    unavailableReasons: reasons,
  };
}
