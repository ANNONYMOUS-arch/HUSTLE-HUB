import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from '../design-system';
import { DashboardShell } from '../components/layout/DashboardShell';
import { useAuth } from '../lib/AuthContext';
import { CANONICAL_DEMO_PRODUCTS, type PublicCatalogProduct } from '../lib/catalog';
import { OFFICIAL_CONTACT_EMAIL } from '../data/legalPolicies';
import { apiRequest } from '../lib/firebase';
import {
  estimatePaystackGatewayFeeKobo,
  isOrderEligibleForRefund,
  type OrderRecord,
  type OrderStatus,
} from '../lib/orders';
import { formatKoboAsNaira } from '../lib/payments';
import { useRouter } from '../lib/RouterContext';
import { VIRTUAL_NUMBER_COUNTRIES } from '../data/virtualNumberCountries';
import {
  VIRTUAL_NUMBER_SERVICES,
  VIRTUAL_NUMBER_TYPE_LABELS,
  type VirtualNumberServiceCode,
  type VirtualNumberType,
} from '../lib/virtualNumbers';

function getOrderStatusBadge(status: OrderStatus): {
  label: string;
  tone: 'emerald' | 'yellow' | 'red' | 'neutral' | 'navy';
} {
  switch (status) {
    case 'completed':
      return { label: 'Completed', tone: 'emerald' };
    case 'fulfilled':
      return { label: 'Fulfilled', tone: 'emerald' };
    case 'processing':
      return { label: 'Processing', tone: 'navy' };
    case 'paid':
      return { label: 'Paid (Queued)', tone: 'yellow' };
    case 'pending_payment':
      return { label: 'Pending Payment', tone: 'yellow' };
    case 'refund_pending':
      return { label: 'Refund Pending', tone: 'yellow' };
    case 'refunded':
      return { label: 'Refunded', tone: 'neutral' };
    case 'failed':
      return { label: 'Failed', tone: 'red' };
  }
}

export function CustomerOrdersPage() {
  const { search, navigate } = useRouter();
  const { getIdToken, userProfile, storeDraft, subscriptionEntitlements } = useAuth();

  const [catalogProducts, setCatalogProducts] = useState<PublicCatalogProduct[]>(() =>
    CANONICAL_DEMO_PRODUCTS.map((p) => ({
      ...p,
      eligibleForCaller:
        (subscriptionEntitlements?.planId ?? 'starter') === 'pro' ||
        p.subscriptionEligibility === 'starter_and_pro',
    })),
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProductId, setSelectedProductId] = useState('prod-01');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [actionOrder, setActionOrder] = useState<OrderRecord | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [cancellingVn, setCancellingVn] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  // M8 Store Notice, Tracking Token & Referral Code from query parameters
  const urlParams = useMemo(() => new URLSearchParams(search), [search]);
  const queryStoreSlug = urlParams.get('store')?.trim() || storeDraft?.storeSlug || '';
  const queryTrackingToken = urlParams.get('trk')?.trim() || '';
  const [referralCode, setReferralCode] = useState(() => urlParams.get('ref')?.trim().toUpperCase() || '');

  // M10 Virtual Numbers Corridor Selection & Checkout Idempotency
  const [vnIso, setVnIso] = useState(() => urlParams.get('vnIso')?.trim().toUpperCase() || 'US');
  const [vnService, setVnService] = useState<VirtualNumberServiceCode>(() => {
    const raw = urlParams.get('vnService')?.trim() as VirtualNumberServiceCode | undefined;
    return raw && VIRTUAL_NUMBER_SERVICES.some((s) => s.serviceCode === raw)
      ? raw
      : 'whatsapp_business';
  });
  const [vnType, setVnType] = useState<VirtualNumberType>(() => {
    const raw = urlParams.get('vnType')?.trim() as VirtualNumberType | undefined;
    return raw && raw in VIRTUAL_NUMBER_TYPE_LABELS ? raw : 'local';
  });
  const [vnCheckBusy, setVnCheckBusy] = useState(false);
  const [vnCheckStatus, setVnCheckStatus] = useState<{
    verified: boolean;
    available: boolean;
    statusReason: string;
    sellingPriceKobo: number | null;
    platformFeeKobo: number;
    gatewayFeeKobo: number;
    isDemoData: boolean;
  } | null>(null);
  const [attemptKey, setAttemptKey] = useState(
    () => `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
  );

  useEffect(() => {
    const qProd = urlParams.get('productId')?.trim();
    const qIso = urlParams.get('vnIso')?.trim().toUpperCase();
    const qSvc = urlParams.get('vnService')?.trim() as VirtualNumberServiceCode | undefined;
    const qType = urlParams.get('vnType')?.trim() as VirtualNumberType | undefined;
    if (qProd) setSelectedProductId(qProd);
    if (qIso) setVnIso(qIso);
    if (qSvc && VIRTUAL_NUMBER_SERVICES.some((s) => s.serviceCode === qSvc)) setVnService(qSvc);
    if (qType && qType in VIRTUAL_NUMBER_TYPE_LABELS) setVnType(qType);
  }, [urlParams]);

  const regenerateAttemptKey = useCallback(() => {
    setAttemptKey(`chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
  }, []);

  const [storeNotice, setStoreNotice] = useState<{
    title: string;
    message: string;
    tone: string;
    expiresAt?: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [catRes, ordRes] = await Promise.all([
        apiRequest<{ products: PublicCatalogProduct[] }>('/api/v1/catalog/products', {
          idToken: token,
        }),
        apiRequest<{ orders: OrderRecord[] }>('/api/v1/orders/customer', {
          idToken: token,
        }),
      ]);
      setCatalogProducts(catRes.products);
      setOrders(ordRes.orders);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load orders workspace.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!queryTrackingToken) return;
    let visitorToken = '';
    try {
      visitorToken = localStorage.getItem('hh_visitor_token') || '';
      if (!visitorToken) {
        visitorToken = `vis_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
        localStorage.setItem('hh_visitor_token', visitorToken);
      }
    } catch {
      visitorToken = `vis_session_${Date.now().toString(36)}`;
    }
    void apiRequest(`/api/v1/public/tracking/${encodeURIComponent(queryTrackingToken)}/visit`, {
      method: 'POST',
      body: { visitorToken },
    }).catch(() => {
      // Non-blocking if link is paused or draft
    });
  }, [queryTrackingToken]);

  useEffect(() => {
    if (!queryStoreSlug) {
      setStoreNotice(null);
      return;
    }
    void apiRequest<{
      available: boolean;
      notice: { title: string; message: string; tone: string; expiresAt?: string } | null;
    }>(`/api/v1/public/stores/${encodeURIComponent(queryStoreSlug)}/notice`)
      .then((res) => {
        setStoreNotice(res.available && res.notice ? res.notice : null);
      })
      .catch(() => setStoreNotice(null));
  }, [queryStoreSlug]);

  useEffect(() => {
    if (!customerName && userProfile?.fullName) {
      setCustomerName(userProfile.fullName);
    }
  }, [customerName, userProfile?.fullName]);

  const selectedProduct = useMemo(
    () => catalogProducts.find((p) => p.productId === selectedProductId) ?? catalogProducts[0],
    [catalogProducts, selectedProductId],
  );

  const estimatedUnitPriceKobo = useMemo(() => {
    if (!selectedProduct) return 0;
    const markup = storeDraft?.defaultMarkupPercent ?? 50;
    return Math.round((selectedProduct.supplierCostKobo * (100 + markup)) / 100);
  }, [selectedProduct, storeDraft?.defaultMarkupPercent]);

  const isVirtualNumberProduct = selectedProduct?.category === 'Virtual numbers';

  const handleVerifyVnCorridor = useCallback(async () => {
    if (!isVirtualNumberProduct) return;
    setVnCheckBusy(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<{
        verified: boolean;
        available: boolean;
        statusReason: string;
        isDemoData: boolean;
        numberType: VirtualNumberType;
        pricing: {
          resellerSellingPriceKobo: number;
          platformFeeKobo: number;
          gatewayFeeKobo: number;
        } | null;
      }>('/api/v1/virtual-numbers/check-availability', {
        method: 'POST',
        idToken: token,
        body: {
          isoCode: vnIso,
          serviceCode: vnService,
          numberType: vnType,
        },
      });
      setVnType(res.numberType);
      setVnCheckStatus({
        verified: res.verified,
        available: res.available,
        statusReason: res.statusReason,
        sellingPriceKobo: res.pricing?.resellerSellingPriceKobo ?? null,
        platformFeeKobo: res.pricing?.platformFeeKobo ?? 0,
        gatewayFeeKobo: res.pricing?.gatewayFeeKobo ?? 0,
        isDemoData: res.isDemoData,
      });
    } catch (err) {
      setVnCheckStatus({
        verified: false,
        available: false,
        statusReason: err instanceof Error ? err.message : 'Unable to check corridor.',
        sellingPriceKobo: null,
        platformFeeKobo: 0,
        gatewayFeeKobo: 0,
        isDemoData: false,
      });
    } finally {
      setVnCheckBusy(false);
    }
  }, [getIdToken, isVirtualNumberProduct, vnIso, vnService, vnType]);

  useEffect(() => {
    if (isVirtualNumberProduct && subscriptionEntitlements?.canCreateNewSales) {
      void handleVerifyVnCorridor();
    } else {
      setVnCheckStatus(null);
    }
  }, [handleVerifyVnCorridor, isVirtualNumberProduct, subscriptionEntitlements?.canCreateNewSales]);

  const handlePlaceSandboxOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setPlacingOrder(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const res = await apiRequest<{ order: OrderRecord; idempotent?: boolean }>(
        '/api/v1/orders/checkout',
        {
          method: 'POST',
          idToken: token,
          body: {
            productId: selectedProduct.productId,
            quantity,
            customerName: customerName.trim() || undefined,
            trackingToken: queryTrackingToken || undefined,
            referralCode: referralCode.trim() || undefined,
            idempotencyKey: attemptKey,
            ...(isVirtualNumberProduct
              ? {
                  virtualNumberSelection: {
                    isoCode: vnIso,
                    serviceCode: vnService,
                    numberType: vnType,
                  },
                }
              : {}),
          },
        },
      );
      setFeedback({
        tone: 'success',
        text: `Sandbox order ${res.order.orderId} created (${formatKoboAsNaira(res.order.totalAmountKobo)}). Confirm sandbox payment below.`,
      });
      setActionOrder(res.order);
      regenerateAttemptKey();
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not place sandbox order.',
      });
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleVerifyOrderPayment = async (orderId: string, outcome: 'paid' | 'failed') => {
    setBusyOrderId(orderId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/v1/orders/${orderId}/verify-payment`,
        {
          method: 'POST',
          idToken: token,
          body: { simulatedOutcome: outcome },
        },
      );
      setActionOrder(res.order);
      setFeedback({
        tone: outcome === 'paid' ? 'success' : 'error',
        text:
          outcome === 'paid'
            ? `Sandbox payment confirmed for ${orderId}. Order is now Paid & Queued.`
            : `Order ${orderId} marked as Failed in sandbox.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to verify order payment.',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRequestRefund = async (orderId: string) => {
    if (refundReason.trim().length < 5) {
      setFeedback({
        tone: 'error',
        text: 'Please provide at least 5 characters explaining the refund reason.',
      });
      return;
    }
    setSubmittingRefund(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<{ order: OrderRecord }>(`/api/v1/orders/${orderId}/refunds`, {
        method: 'POST',
        idToken: token,
        body: { refundReason: refundReason.trim() },
      });
      setRefundReason('');
      setActionOrder(res.order);
      setFeedback({
        tone: 'info',
        text: `Sandbox refund request recorded for ${orderId}. Awaiting platform admin review.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not submit refund request.',
      });
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleCancelVirtualNumberReservation = async (orderId: string) => {
    setCancellingVn(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/v1/orders/${orderId}/virtual-number/cancel`,
        {
          method: 'POST',
          idToken: token,
          body: { reason: 'Cancelled before live activation in customer order view' },
        },
      );
      setActionOrder(res.order);
      setFeedback({
        tone: 'info',
        text: `Virtual number reservation cancelled safely before activation for order ${orderId}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel reservation.',
      });
    } finally {
      setCancellingVn(false);
    }
  };

  const subActive = subscriptionEntitlements?.canCreateNewSales;

  return (
    <DashboardShell
      pageTitle="Sandbox Storefront & Customer Orders"
      breadcrumb="Orders & Fulfilment / Customer Experience"
      headerAction={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard?section=orders')}
          >
            Reseller Order Desk
          </Button>
          <Button variant="highlight" size="sm" onClick={() => navigate('/checkout')}>
            Subscription Sandbox
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <PageHeader
          kicker="M5 Order Management & Fulfilment Foundation"
          title="Storefront Checkout & Order History"
          description="Place sandbox customer orders with frozen integer-kobo snapshots, verify test payment status, inspect delivery references, and submit refund requests."
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadData()}
            >
              Refresh
            </Button>
          }
        />

        <Alert tone="info" title="Sandbox Order Environment:">
          All checkout payments, fulfilment delivery references, and refund requests operate in Sandbox Mode. No real bank charges or live supplier allocations are executed.
        </Alert>

        {storeNotice && (
          <Alert tone="warning" title={`Store Notice — ${storeNotice.title}`}>
            <span className="inline-flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>{storeNotice.message}</span>
            </span>
          </Alert>
        )}

        {!subActive && (
          <Alert tone="warning" title="Verify Sandbox Subscription to Place Test Orders">
            Your store requires an active Starter or Pro sandbox subscription before new customer orders can be created. Activate one in less than 10 seconds on the Sandbox Checkout page.
          </Alert>
        )}

        {feedback && (
          <Alert tone={feedback.tone} title="Order Update">
            {feedback.text}
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Sandbox Storefront Checkout Card */}
          <Card elevated className="lg:col-span-5">
            <CardHeader
              title="Sandbox Storefront Checkout"
              description={`Store: ${storeDraft?.storeName?.trim() || 'Your HUSTLE HUB Store'} (${storeDraft?.defaultMarkupPercent ?? 50}% markup)`}
              action={<Badge tone="yellow">Sandbox Mode</Badge>}
            />
            <CardBody>
              <form onSubmit={handlePlaceSandboxOrder} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="order-product-select" className="block text-sm font-medium text-[#0D0F12]">
                    Select Product
                  </label>
                  <select
                    id="order-product-select"
                    value={selectedProductId}
                    onChange={(e) => {
                      setSelectedProductId(e.target.value);
                      regenerateAttemptKey();
                    }}
                    className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2.5 text-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    {catalogProducts.map((p) => (
                      <option key={p.productId} value={p.productId}>
                        {p.name} ({p.subscriptionEligibility === 'starter_and_pro' ? 'Starter + Pro' : 'Pro Only'})
                      </option>
                    ))}
                  </select>
                </div>

                {isVirtualNumberProduct && (
                  <div className="rounded-[12px] border border-[#E5E5E0] bg-[#F8F8F6] p-3.5 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0D0F12] inline-flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" /> Virtual Number Corridor
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('/marketplace?tab=virtual-numbers')}
                        className="font-semibold text-[#0D0F12] underline cursor-pointer"
                      >
                        Browse All 138 Countries
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label htmlFor="vn-country-select" className="block font-medium text-[#0D0F12]">
                          Country ({VIRTUAL_NUMBER_COUNTRIES.length} ISO)
                        </label>
                        <select
                          id="vn-country-select"
                          value={vnIso}
                          onChange={(e) => {
                            setVnIso(e.target.value);
                            regenerateAttemptKey();
                          }}
                          className="w-full rounded-[8px] border border-[#E5E5E0] bg-white px-2.5 py-2 text-xs text-[#0D0F12]"
                        >
                          {VIRTUAL_NUMBER_COUNTRIES.map((c) => (
                            <option key={c.isoCode} value={c.isoCode}>
                              {c.flag} {c.countryName} ({c.dialCode})
                              {c.isDemoSeedCorridor ? ' · Demo' : ' · Pending'}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="vn-service-select" className="block font-medium text-[#0D0F12]">
                          Service
                        </label>
                        <select
                          id="vn-service-select"
                          value={vnService}
                          onChange={(e) => {
                            setVnService(e.target.value as VirtualNumberServiceCode);
                            regenerateAttemptKey();
                          }}
                          className="w-full rounded-[8px] border border-[#E5E5E0] bg-white px-2.5 py-2 text-xs text-[#0D0F12]"
                        >
                          {VIRTUAL_NUMBER_SERVICES.map((svc) => (
                            <option key={svc.serviceCode} value={svc.serviceCode}>
                              {svc.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[#525866]">
                        {vnCheckBusy
                          ? 'Checking server availability...'
                          : vnCheckStatus?.statusReason || 'Verify server corridor status'}
                      </span>
                      <Badge
                        tone={
                          vnCheckStatus?.available
                            ? 'emerald'
                            : vnCheckBusy
                              ? 'yellow'
                              : 'red'
                        }
                      >
                        {vnCheckStatus?.available
                          ? 'Available (Demo)'
                          : vnCheckBusy
                            ? 'Checking...'
                            : 'Unavailable'}
                      </Badge>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Quantity"
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)));
                      regenerateAttemptKey();
                    }}
                  />
                  <Input
                    label="Customer Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                  />
                </div>

                <Input
                  label="Referral Code (Optional)"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="e.g. HHREF-XXXX"
                  helperText={
                    queryTrackingToken
                      ? `Tracking attribution active (${queryTrackingToken})`
                      : 'Self-referrals are automatically blocked.'
                  }
                />

                {selectedProduct && (() => {
                  const unitPriceKobo =
                    isVirtualNumberProduct && vnCheckStatus?.sellingPriceKobo
                      ? vnCheckStatus.sellingPriceKobo
                      : estimatedUnitPriceKobo;
                  const estTotalKobo = unitPriceKobo * quantity;
                  const estPlatformFeeKobo = Math.round(
                    (estTotalKobo * (selectedProduct.platformFeeRateBps || 250)) / 10000,
                  );
                  const estGatewayFeeKobo = estimatePaystackGatewayFeeKobo(estTotalKobo);
                  const estCostTotalKobo = selectedProduct.supplierCostKobo * quantity;
                  const coversBothFees =
                    isVirtualNumberProduct && vnCheckStatus?.sellingPriceKobo
                      ? true
                      : estTotalKobo >= estCostTotalKobo + estPlatformFeeKobo + estGatewayFeeKobo;
                  return (
                    <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#525866]">Storefront Unit Price</span>
                        <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                          {formatKoboAsNaira(unitPriceKobo)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#525866]">Customer Total (No Surcharge)</span>
                        <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                          {formatKoboAsNaira(estTotalKobo)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#525866]">Reseller Margin Fees (Sandbox Est.)</span>
                        <span className="font-mono text-[#525866] tabular-nums">
                          2.5% ({formatKoboAsNaira(estPlatformFeeKobo)}) + Paystack est. {formatKoboAsNaira(estGatewayFeeKobo)}
                        </span>
                      </div>
                      {!coversBothFees && (
                        <p className="text-[11px] font-semibold text-[#B91C1C]">
                          Selling price is below wholesale cost + fees. Store markup must be raised before checkout can proceed.
                        </p>
                      )}
                      <div className="flex justify-between pt-1 border-t border-[#E5E5E0]">
                        <span className="text-[#525866]">Data Source</span>
                        <Badge tone={selectedProduct.isDemoData ? 'neutral' : 'emerald'}>
                          {selectedProduct.isDemoData ? 'Demo Listing' : 'Approved Supplier'}
                        </Badge>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-[#E5E5E0]">
                        <span className="text-[#525866]">Plan Eligibility</span>
                        <Badge tone={selectedProduct.subscriptionEligibility === 'starter_and_pro' ? 'yellow' : 'navy'}>
                          {selectedProduct.subscriptionEligibility === 'starter_and_pro' ? 'Starter + Pro' : 'Pro Only'}
                        </Badge>
                      </div>
                      {subActive && !selectedProduct.eligibleForCaller && (
                        <p className="text-[11px] font-semibold text-[#B91C1C]">
                          View-only on Starter: {selectedProduct.category} requires an active Pro plan to purchase.
                        </p>
                      )}
                    </div>
                  );
                })()}

                {subActive ? (
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={
                      Boolean(selectedProduct && !selectedProduct.eligibleForCaller) ||
                      (isVirtualNumberProduct && vnCheckStatus !== null && !vnCheckStatus.available)
                    }
                    isLoading={placingOrder}
                    leftIcon={<ShoppingBag className="w-4 h-4" />}
                  >
                    {selectedProduct && !selectedProduct.eligibleForCaller
                      ? 'Pro Plan Required to Purchase'
                      : isVirtualNumberProduct && vnCheckStatus && !vnCheckStatus.available
                        ? 'Selected Corridor Unavailable'
                        : 'Create Sandbox Order'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="highlight"
                    fullWidth
                    leftIcon={<CreditCard className="w-4 h-4" />}
                    onClick={() => navigate('/checkout')}
                  >
                    Activate Sandbox Plan First
                  </Button>
                )}
              </form>
            </CardBody>
          </Card>

          {/* Right: Customer Order History */}
          <Card className="lg:col-span-7">
            <CardHeader
              title="My Order Receipts & Fulfilment Status"
              description="Click any order to confirm sandbox payment, inspect delivery code, or request a refund."
              action={<Badge tone="neutral">{orders.length} Orders</Badge>}
            />
            <CardBody>
              {loading ? (
                <LoadingState rows={4} label="Loading customer orders..." />
              ) : orders.length === 0 ? (
                <EmptyState
                  icon={<Receipt className="w-5 h-5" />}
                  title="No customer orders yet"
                  description="Place a sandbox order on the left to test checkout confirmation, fulfilment lifecycle tracking, and refunds."
                />
              ) : (
                <div className="divide-y divide-[#E5E5E0]">
                  {orders.map((ord) => {
                    const badge = getOrderStatusBadge(ord.orderStatus);
                    return (
                      <div
                        key={ord.orderId}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0D0F12]">
                              {ord.orderId}
                            </span>
                            <Badge tone={badge.tone}>{badge.label}</Badge>
                          </div>
                          <p className="text-sm font-semibold text-[#0D0F12] truncate">
                            {ord.quantity}x {ord.productName}
                          </p>
                          <p className="text-xs text-[#525866]">
                            {ord.storeName} · Payment: {ord.paymentStatus} · Fulfilment: {ord.fulfilmentStatus}
                          </p>
                          {ord.virtualNumberSelection && (
                            <p className="text-[11px] font-mono text-[#0D0F12]">
                              {ord.virtualNumberSelection.countryName} ({ord.virtualNumberSelection.dialCode}) ·{' '}
                              {ord.virtualNumberSelection.serviceLabel} ·{' '}
                              {ord.virtualNumberSelection.availabilityMode === 'demo_sandbox' ? 'Demo Corridor' : 'Live'}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm font-bold text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(ord.totalAmountKobo)}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActionOrder(ord)}
                          >
                            Manage
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Customer Order Detail & Payment/Refund Modal */}
      <Modal
        isOpen={Boolean(actionOrder)}
        onClose={() => {
          setActionOrder(null);
          setRefundReason('');
        }}
        title={actionOrder ? `Order ${actionOrder.orderId}` : 'Order Details'}
        description={actionOrder ? `${actionOrder.productName} · ${actionOrder.storeName}` : ''}
        footer={
          <Button variant="primary" size="sm" onClick={() => setActionOrder(null)}>
            Close
          </Button>
        }
      >
        {actionOrder && (
          <div className="space-y-4 text-sm">
            <div className="divide-y divide-[#E5E5E0] text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Order Lifecycle Status</span>
                <Badge tone={getOrderStatusBadge(actionOrder.orderStatus).tone}>
                  {getOrderStatusBadge(actionOrder.orderStatus).label}
                </Badge>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Customer Total Paid / Due (No Surcharge)</span>
                <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(actionOrder.totalAmountKobo)} ({actionOrder.quantity} ×{' '}
                  {formatKoboAsNaira(actionOrder.unitSellingPriceKobo)})
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Payment Reference</span>
                <span className="font-mono text-[#0D0F12]">
                  {actionOrder.paymentReference || 'Awaiting payment verification'}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Fulfilment Reference</span>
                <span className="font-mono text-[#0D0F12]">
                  {actionOrder.fulfilmentReference || 'Pending reseller fulfilment'}
                </span>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <span className="text-[#525866]">Delivery Note</span>
                <span className="text-right text-[#0D0F12]">{actionOrder.fulfilmentNote}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Support Contact</span>
                <span className="text-[#0D0F12]">
                  {storeDraft?.contactEmail || userProfile?.email || OFFICIAL_CONTACT_EMAIL}
                </span>
              </div>
              {actionOrder.virtualNumberSelection && (
                <>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Virtual Number Corridor</span>
                    <span className="font-semibold text-[#0D0F12]">
                      {actionOrder.virtualNumberSelection.countryName} (
                      {actionOrder.virtualNumberSelection.dialCode}) ·{' '}
                      {actionOrder.virtualNumberSelection.serviceLabel}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Sandbox Reservation / Preview</span>
                    <span className="font-mono text-[#0D0F12]">
                      {actionOrder.virtualNumberSelection.demoPreviewIdentifier ||
                        actionOrder.virtualNumberSelection.reservationId}
                    </span>
                  </div>
                </>
              )}
            </div>

            {actionOrder.orderStatus === 'pending_payment' && (
              <div className="rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#0D0F12] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Sandbox Payment Confirmation
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={busyOrderId === actionOrder.orderId}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => void handleVerifyOrderPayment(actionOrder.orderId, 'paid')}
                  >
                    Confirm Sandbox Paid
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={busyOrderId === actionOrder.orderId}
                    leftIcon={<XCircle className="w-3.5 h-3.5" />}
                    onClick={() => void handleVerifyOrderPayment(actionOrder.orderId, 'failed')}
                  >
                    Simulate Payment Failed
                  </Button>
                </div>
              </div>
            )}

            {actionOrder.virtualNumberSelection?.reservationId &&
              (actionOrder.orderStatus === 'pending_payment' || actionOrder.orderStatus === 'paid') && (
                <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#525866]">
                    Cancel Virtual Number reservation safely before live activation:
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={cancellingVn}
                    onClick={() => void handleCancelVirtualNumberReservation(actionOrder.orderId)}
                  >
                    Cancel Reservation
                  </Button>
                </div>
              )}

            {isOrderEligibleForRefund(actionOrder) && (
              <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#0D0F12] flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" /> Request Sandbox Refund
                </p>
                <Input
                  label="Reason for refund"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Describe why a refund adjustment is needed..."
                />
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={submittingRefund}
                  onClick={() => void handleRequestRefund(actionOrder.orderId)}
                >
                  Submit Refund Request
                </Button>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-[#525866]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D0F12] shrink-0" />
              <span>
                Order totals are frozen at purchase time in integer kobo. Navigate to Reseller Order Desk to advance fulfilment status.
              </span>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
