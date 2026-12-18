import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Edit3,
  ExternalLink,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { DashboardSectionId, DashboardShell } from '../components/layout/DashboardShell';
import { AnalyticsSection } from '../components/dashboard/AnalyticsSection';
import { CustomersSection } from '../components/dashboard/CustomersSection';
import { MarketingSection } from '../components/dashboard/MarketingSection';
import { MoneySection } from '../components/dashboard/MoneySection';
import { ReferralsSection } from '../components/dashboard/ReferralsSection';
import { SmartProfitEngineSection } from '../components/dashboard/SmartProfitEngineSection';
import { StoreNoticeSection } from '../components/dashboard/StoreNoticeSection';
import { TrackingLinksSection } from '../components/dashboard/TrackingLinksSection';
import { TransactionsSection } from '../components/dashboard/TransactionsSection';
import { WithdrawalsSection } from '../components/dashboard/WithdrawalsSection';
import { formatNairaCurrency, PLAN_DEFINITIONS } from '../data/pricing';
import { computeResellerPriceKobo, type PublicCatalogProduct } from '../lib/catalog';
import { type BusinessAnalyticsReport } from '../lib/analytics';
import { useAuth } from '../lib/AuthContext';
import { apiRequest } from '../lib/firebase';
import { type LedgerTransactionRecord, type ResellerWalletSummaryKobo } from '../lib/ledger';
import {
  getOrderFeeBreakdownKobo,
  isOrderEligibleForRefund,
  type OrderRecord,
  type ResellerOrdersSummaryKobo,
} from '../lib/orders';
import { formatKoboAsNaira } from '../lib/payments';
import { calculateStoreReadiness } from '../lib/storeWizard';
import { useRouter } from '../lib/RouterContext';

const SECTION_META: Record<DashboardSectionId, { title: string; breadcrumb: string }> = {
  overview: { title: 'Overview', breadcrumb: 'Reseller Dashboard / Overview' },
  'my-store': { title: 'My Store', breadcrumb: 'Reseller Dashboard / My Store' },
  products: { title: 'Products', breadcrumb: 'Reseller Dashboard / Products' },
  orders: { title: 'Orders', breadcrumb: 'Reseller Dashboard / Orders' },
  money: { title: 'Money & Ledger', breadcrumb: 'Reseller Dashboard / Money (Sandbox)' },
  transactions: { title: 'Ledger Transactions', breadcrumb: 'Reseller Dashboard / Transactions' },
  withdrawals: { title: 'Withdrawals (Sandbox)', breadcrumb: 'Reseller Dashboard / Withdrawals' },
  customers: { title: 'Customers', breadcrumb: 'Reseller Dashboard / Customers' },
  marketing: { title: 'Marketing & Growth', breadcrumb: 'Reseller Dashboard / Marketing' },
  'tracking-links': { title: 'Tracking Links & QR', breadcrumb: 'Reseller Dashboard / Tracking Links' },
  referrals: { title: 'Referral Programme', breadcrumb: 'Reseller Dashboard / Referrals' },
  'store-notice': { title: 'Store Notice', breadcrumb: 'Reseller Dashboard / Store Notice' },
  wallet: { title: 'Money & Ledger', breadcrumb: 'Reseller Dashboard / Money (Sandbox)' },
  analytics: { title: 'Business Analytics', breadcrumb: 'Reseller Dashboard / Analytics & BI' },
  'smart-profit-engine': {
    title: 'Smart Profit Engine',
    breadcrumb: 'Reseller Dashboard / Smart Profit Engine (Pro)',
  },
  settings: { title: 'Settings', breadcrumb: 'Reseller Dashboard / Settings' },
};

function getInitialSectionFromSearch(search: string): DashboardSectionId {
  const params = new URLSearchParams(search);
  const raw = params.get('section') as DashboardSectionId | null;
  if (raw && raw in SECTION_META) {
    return raw;
  }
  return 'overview';
}

export function DashboardPage() {
  const { search, navigate } = useRouter();
  const { firebaseUser, userProfile, storeDraft, subscriptionEntitlements, getIdToken } = useAuth();
  const [activeSection, setActiveSection] = useState<DashboardSectionId>(() =>
    getInitialSectionFromSearch(search)
  );

  // Persisted Reseller Orders, Analytics Overview, Wallet Ledger, and Live Catalog State
  const [resellerOrders, setResellerOrders] = useState<OrderRecord[]>([]);
  const [ordersSummary, setOrdersSummary] = useState<ResellerOrdersSummaryKobo | null>(null);
  const [analyticsReport, setAnalyticsReport] = useState<BusinessAnalyticsReport | null>(null);
  const [walletSummary, setWalletSummary] = useState<ResellerWalletSummaryKobo | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<LedgerTransactionRecord[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<
    Array<PublicCatalogProduct & { eligibleForCaller: boolean }>
  >([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'all' | 'pending' | 'processing' | 'completed' | 'failed' | 'refunded'
  >('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedRealOrder, setSelectedRealOrder] = useState<OrderRecord | null>(null);
  const [orderActionBusy, setOrderActionBusy] = useState(false);
  const [resellerRefundReason, setResellerRefundReason] = useState('');
  const [orderFeedback, setOrderFeedback] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const loadResellerOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOverviewLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [ordersRes, analyticsRes, walletRes, catalogRes] = await Promise.all([
        apiRequest<{
          orders: OrderRecord[];
          summary: ResellerOrdersSummaryKobo;
        }>('/api/v1/orders/reseller', { idToken: token }),
        apiRequest<{ report: BusinessAnalyticsReport }>('/api/v1/analytics/overview?preset=30d', {
          idToken: token,
        }).catch(() => null),
        apiRequest<{
          wallet: ResellerWalletSummaryKobo;
          recentTransactions: LedgerTransactionRecord[];
        }>('/api/v1/ledger/wallet', { idToken: token }).catch(() => null),
        apiRequest<{
          products: Array<PublicCatalogProduct & { eligibleForCaller: boolean }>;
        }>('/api/v1/catalog/products', { idToken: token }).catch(() => null),
      ]);
      setResellerOrders(ordersRes.orders);
      setOrdersSummary(ordersRes.summary);
      if (analyticsRes?.report) setAnalyticsReport(analyticsRes.report);
      if (walletRes?.wallet) setWalletSummary(walletRes.wallet);
      if (walletRes?.recentTransactions) setRecentTransactions(walletRes.recentTransactions);
      if (catalogRes?.products) setCatalogProducts(catalogRes.products);
    } catch {
      // Keep graceful empty state if endpoint temporarily unreachable
    } finally {
      setOrdersLoading(false);
      setOverviewLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadResellerOrders();
  }, [loadResellerOrders]);

  const filteredRealOrders = useMemo(() => {
    const q = orderSearchQuery.trim().toLowerCase();
    return resellerOrders.filter((ord) => {
      if (orderStatusFilter === 'pending' && ord.orderStatus !== 'pending_payment') return false;
      if (
        orderStatusFilter === 'processing' &&
        ord.orderStatus !== 'paid' &&
        ord.orderStatus !== 'processing' &&
        ord.orderStatus !== 'fulfilled' &&
        ord.orderStatus !== 'refund_pending'
      ) {
        return false;
      }
      if (orderStatusFilter === 'completed' && ord.orderStatus !== 'completed') return false;
      if (orderStatusFilter === 'failed' && ord.orderStatus !== 'failed') return false;
      if (orderStatusFilter === 'refunded' && ord.orderStatus !== 'refunded') return false;
      if (
        q &&
        !ord.orderId.toLowerCase().includes(q) &&
        !ord.productName.toLowerCase().includes(q) &&
        !ord.customerName.toLowerCase().includes(q) &&
        !ord.customerEmail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [resellerOrders, orderStatusFilter, orderSearchQuery]);

  const handleTransitionRealOrder = async (
    orderId: string,
    targetStatus: 'processing' | 'fulfilled' | 'completed' | 'failed',
  ) => {
    setOrderActionBusy(true);
    setOrderFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/v1/orders/${orderId}/transition`,
        {
          method: 'POST',
          idToken: token,
          body: { targetStatus },
        },
      );
      setSelectedRealOrder(res.order);
      setOrderFeedback({
        tone: 'success',
        text: `Order ${orderId} moved to ${targetStatus}.`,
      });
      await loadResellerOrders();
    } catch (err) {
      setOrderFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update order status.',
      });
    } finally {
      setOrderActionBusy(false);
    }
  };

  const handleVerifyRealOrderPayment = async (orderId: string, simulatedOutcome: 'paid' | 'failed') => {
    setOrderActionBusy(true);
    setOrderFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/v1/orders/${orderId}/verify-payment`,
        {
          method: 'POST',
          idToken: token,
          body: { simulatedOutcome },
        },
      );
      setSelectedRealOrder(res.order);
      setOrderFeedback({
        tone: simulatedOutcome === 'paid' ? 'success' : 'error',
        text: `Order ${orderId} payment verified as ${simulatedOutcome}.`,
      });
      await loadResellerOrders();
    } catch (err) {
      setOrderFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to verify order payment.',
      });
    } finally {
      setOrderActionBusy(false);
    }
  };

  const handleResellerRequestRefund = async (orderId: string) => {
    if (resellerRefundReason.trim().length < 5) {
      setOrderFeedback({ tone: 'error', text: 'Enter at least 5 characters for refund reason.' });
      return;
    }
    setOrderActionBusy(true);
    setOrderFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{ order: OrderRecord }>(`/api/v1/orders/${orderId}/refunds`, {
        method: 'POST',
        idToken: token,
        body: { refundReason: resellerRefundReason.trim() },
      });
      setResellerRefundReason('');
      setSelectedRealOrder(res.order);
      setOrderFeedback({
        tone: 'info',
        text: `Refund request logged for ${orderId} (awaiting admin approval).`,
      });
      await loadResellerOrders();
    } catch (err) {
      setOrderFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit refund request.',
      });
    } finally {
      setOrderActionBusy(false);
    }
  };

  useEffect(() => {
    setActiveSection(getInitialSectionFromSearch(search));
  }, [search]);

  const handleSelectSection = (section: DashboardSectionId) => {
    setActiveSection(section);
    navigate(`/dashboard?section=${section}`, { replace: true });
  };

  const readiness = storeDraft
    ? calculateStoreReadiness(storeDraft, Boolean(firebaseUser?.emailVerified))
    : null;
  const activePlanId =
    subscriptionEntitlements?.effectiveStatus === 'active' && subscriptionEntitlements.planId
      ? subscriptionEntitlements.planId
      : storeDraft?.intendedPlanId ?? userProfile?.intendedPlanId ?? 'starter';
  const savedPlanName = PLAN_DEFINITIONS[activePlanId].name;
  const isStorePublished = subscriptionEntitlements?.effectiveStatus === 'active';

  const overviewKpis = analyticsReport?.kpis;
  const soldProducts = useMemo(
    () => (analyticsReport?.productPerformance ?? []).filter((p) => p.paidOrders > 0).slice(0, 4),
    [analyticsReport],
  );

  const meta = SECTION_META[activeSection];

  return (
    <DashboardShell
      pageTitle={meta.title}
      breadcrumb={meta.breadcrumb}
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      headerAction={
        <Button
          variant="primary"
          size="sm"
          rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
          onClick={() => navigate('/onboarding')}
        >
          Store Setup Wizard
        </Button>
      }
    >
      <div className="mb-6 space-y-3">
        {storeDraft && (
          <Card padding="md" className="border-[#0D0F12]/15 bg-white">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#0D0F12]">
                    {storeDraft.storeName.trim() || 'Your Store Draft'}
                  </span>
                  <Badge tone={isStorePublished ? 'emerald' : 'yellow'}>
                    {isStorePublished ? 'Active Sandbox Storefront' : 'Private Draft (Not Published)'}
                  </Badge>
                  <Badge tone="neutral">
                    {savedPlanName} {isStorePublished ? 'Plan' : 'Intent'}
                  </Badge>
                  <Badge
                    tone={
                      subscriptionEntitlements?.effectiveStatus === 'active'
                        ? 'emerald'
                        : subscriptionEntitlements?.effectiveStatus === 'expired'
                          ? 'red'
                          : 'neutral'
                    }
                  >
                    Sandbox Sub: {(subscriptionEntitlements?.effectiveStatus ?? 'inactive').toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-[#525866]">
                  URL: <span className="font-mono">{(storeDraft.storeSlug || 'your-store')}.hustlehub.app</span>
                  {readiness ? ` · Readiness ${readiness.scorePercent}% (${readiness.completedCount}/${readiness.totalChecks})` : ''}
                  {' · '}
                  {subscriptionEntitlements?.canAccessProCategories
                    ? 'All 8 Pro categories unlocked (sandbox)'
                    : subscriptionEntitlements?.canAccessStarterCategories
                      ? 'Starter 2 categories unlocked (sandbox)'
                      : 'Complete sandbox checkout to verify subscription entitlements.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => navigate('/store-builder')}>
                  Quick Preview
                </Button>
                <Button
                  variant="highlight"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/checkout?plan=${storeDraft.intendedPlanId}&billing=${storeDraft.intendedBillingPeriod}`,
                    )
                  }
                >
                  Sandbox Checkout
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
                  Resume Store Setup
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Alert tone="info" title="Sandbox Environment Telemetry:">
          Metrics below reflect your store’s persisted orders, Option A integer-kobo snapshots, and double-entry ledger records in sandbox mode. Zero-activity accounts show ₦0 until verified sandbox orders settle.
        </Alert>
      </div>

      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* 4 Persisted Summary Cards: Paid Sales (30d), Total Orders, Available Balance, Net Profit (30d) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Paid Sales (30d)</span>
                <Wallet className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(overviewKpis?.grossPaidRevenueKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                {overviewKpis?.paidOrdersCount ?? 0} verified paid order(s)
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Total Store Orders</span>
                <ShoppingCart className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {ordersSummary?.totalOrders ?? overviewKpis?.totalOrdersCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                {ordersSummary?.completedOrders ?? 0} completed · {ordersSummary?.refundedOrders ?? 0} refunded
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Available Balance</span>
                <Badge tone="yellow">Sandbox</Badge>
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(walletSummary?.availableBalanceKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                Pending earnings: {formatKoboAsNaira(walletSummary?.pendingEarningsKobo ?? 0)}
              </p>
            </Card>

            <Card tone="dark" padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#D1D5DB]">Net Earnings (30d)</span>
                <TrendingUp className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                {formatKoboAsNaira(overviewKpis?.netProfitKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#D1D5DB]">
                {overviewKpis?.netMarginPercent ?? 0}% net margin after Option A fees
              </p>
            </Card>
          </div>

          {/* Row 2: Sales performance chart + Quick actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-8">
              <CardHeader
                title="Sales Performance (Last 30 Days)"
                description="Store-scoped gross paid sales (black) vs. net reseller earnings after fees (amber)"
                action={
                  <Button variant="outline" size="sm" onClick={() => handleSelectSection('analytics')}>
                    Full Analytics
                  </Button>
                }
              />
              <CardBody>
                {overviewLoading ? (
                  <LoadingState rows={3} label="Loading persisted store performance..." />
                ) : !overviewKpis || overviewKpis.paidOrdersCount === 0 ? (
                  <EmptyState
                    icon={<TrendingUp className="w-5 h-5" />}
                    title="No paid sales recorded in the last 30 days"
                    description="Revenue and net profit charts populate automatically from verified sandbox customer orders (excluding failed and refunded transactions)."
                    action={
                      <Button variant="primary" size="sm" onClick={() => navigate('/orders')}>
                        Place Sandbox Test Order
                      </Button>
                    }
                  />
                ) : (
                  <div className="h-64 w-full min-w-0" data-testid="sales-performance-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={analyticsReport?.charts.revenueVsProfitSeries ?? []}
                        margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="hhSalesFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0D0F12" stopOpacity={0.14} />
                            <stop offset="95%" stopColor="#0D0F12" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="hhProfitFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#EAB308" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#EAB308" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#525866' }}
                          axisLine={{ stroke: '#E5E5E0' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#525866' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(value) => `₦${Math.round(Number(value) / 1000)}k`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E5E5E0',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                          formatter={(value, name) => [
                            formatNairaCurrency(Number(value)),
                            name === 'revenueNaira' ? 'Paid Sales' : 'Net Earnings',
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenueNaira"
                          stroke="#0D0F12"
                          strokeWidth={2}
                          fill="url(#hhSalesFill)"
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="netProfitNaira"
                          stroke="#CA8A04"
                          strokeWidth={2}
                          fill="url(#hhProfitFill)"
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Quick Actions (Exact 5 actions) */}
            <Card className="lg:col-span-4">
              <CardHeader
                title="Quick Actions"
                description="Jump directly to store and profit workflows"
              />
              <CardBody className="pt-2 space-y-2.5">
                <Button
                  variant="highlight"
                  fullWidth
                  size="sm"
                  leftIcon={<ExternalLink className="w-4 h-4" />}
                  onClick={() => navigate('/orders')}
                >
                  Open Store Checkout
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  size="sm"
                  leftIcon={<Package className="w-4 h-4" />}
                  onClick={() => navigate('/marketplace')}
                >
                  Manage Products
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  size="sm"
                  leftIcon={<ShoppingCart className="w-4 h-4" />}
                  onClick={() => handleSelectSection('orders')}
                >
                  View Orders
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  size="sm"
                  leftIcon={<Edit3 className="w-4 h-4" />}
                  onClick={() => navigate('/store-builder')}
                >
                  Edit Store
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  size="sm"
                  leftIcon={<Calculator className="w-4 h-4" />}
                  onClick={() => handleSelectSection('smart-profit-engine')}
                >
                  View Profit
                </Button>
              </CardBody>
            </Card>
          </div>

          {/* Row 3: Recent Orders + Best-Selling Products + Recent Ledger Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Recent Store Orders"
                description="Your latest persisted customer checkout orders"
                action={
                  <Button variant="outline" size="sm" onClick={() => handleSelectSection('orders')}>
                    View All
                  </Button>
                }
              />
              <CardBody>
                {ordersLoading ? (
                  <LoadingState rows={3} label="Loading persisted orders..." />
                ) : resellerOrders.length === 0 ? (
                  <EmptyState
                    icon={<ShoppingCart className="w-5 h-5" />}
                    title="No store orders yet"
                    description="Customer orders placed through your storefront appear here with frozen kobo snapshots."
                    action={
                      <Button variant="primary" size="sm" onClick={() => navigate('/orders')}>
                        Place Sandbox Order
                      </Button>
                    }
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                          <th className="py-2.5 pr-4">Order</th>
                          <th className="py-2.5 pr-4">Customer &amp; Product</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 pr-4 text-right">Total</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E0] text-sm">
                        {resellerOrders.slice(0, 5).map((order) => (
                          <tr key={order.orderId} className="hover:bg-[#F8F8F6]">
                            <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12] tabular-nums whitespace-nowrap">
                              {order.orderId}
                            </td>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-[#0D0F12]">{order.customerName}</p>
                              <p className="text-xs text-[#525866]">
                                {order.productName} · {order.quantity}×
                              </p>
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <Badge
                                tone={
                                  order.orderStatus === 'completed' || order.orderStatus === 'fulfilled'
                                    ? 'emerald'
                                    : order.orderStatus === 'failed'
                                      ? 'red'
                                      : order.orderStatus === 'refunded'
                                        ? 'neutral'
                                        : 'yellow'
                                }
                              >
                                {order.orderStatus}
                              </Badge>
                            </td>
                            <td className="py-3 pr-4 text-right font-mono text-sm text-[#0D0F12] tabular-nums">
                              {formatKoboAsNaira(order.totalAmountKobo)}
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Manage ${order.orderId}`}
                                onClick={() => setSelectedRealOrder(order)}
                              >
                                Manage
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardBody>
            </Card>

            <div className="lg:col-span-5 space-y-6">
              {/* Best-selling products */}
              <Card>
                <CardHeader
                  title="Best-Selling Products (30d)"
                  description="Verified paid orders ranked by net reseller earnings"
                  action={
                    <Button variant="outline" size="sm" onClick={() => handleSelectSection('products')}>
                      Catalog
                    </Button>
                  }
                />
                <CardBody className="pt-2 divide-y divide-[#E5E5E0]">
                  {soldProducts.length === 0 ? (
                    <EmptyState
                      icon={<Package className="w-5 h-5" />}
                      title="No product sales recorded yet"
                      description="Top-performing SKUs appear here once paid orders verify."
                    />
                  ) : (
                    soldProducts.map((item) => (
                      <div key={item.productId} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-[#0D0F12] truncate">
                            {item.productName}
                          </p>
                          <p className="text-xs text-[#525866]">
                            {item.category} · <span className="tabular-nums">{item.unitsSold}</span> units
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-semibold text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(item.grossRevenueKobo)}
                          </p>
                          <p className="font-mono text-xs text-[#065F46] tabular-nums">
                            +{formatKoboAsNaira(item.netProfitKobo)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>

              {/* Recent ledger transactions */}
              <Card>
                <CardHeader
                  title="Recent Ledger Entries"
                  description="Double-entry kobo postings on your store wallet"
                  action={
                    <Button variant="ghost" size="sm" onClick={() => handleSelectSection('transactions')}>
                      All Entries
                    </Button>
                  }
                />
                <CardBody className="pt-2 divide-y divide-[#E5E5E0]">
                  {recentTransactions.length === 0 ? (
                    <EmptyState
                      icon={<Receipt className="w-5 h-5" />}
                      title="No ledger entries posted yet"
                      description="Verified payments, settlements, and refund reversals post here automatically."
                    />
                  ) : (
                    recentTransactions.slice(0, 5).map((txn) => {
                      const isCredit =
                        txn.category === 'settlement_release' ||
                        txn.category === 'customer_payment' ||
                        txn.category === 'withdrawal_release';
                      return (
                        <div key={txn.transactionId} className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                                isCredit
                                  ? 'bg-[#FEF08A] text-[#0D0F12]'
                                  : 'bg-[#F8F8F6] text-[#525866]'
                              }`}
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0D0F12] truncate">
                                {txn.description}
                              </p>
                              <p className="text-[11px] text-[#525866]">
                                {txn.category} · {txn.occurredAt.slice(0, 10)}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#0D0F12] tabular-nums shrink-0">
                            {formatKoboAsNaira(txn.totalDebitKobo)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'my-store' && (
        <div className="space-y-6">
          <PageHeader
            title="My Store Summary"
            description="Your storefront configuration persisted in Cloud Firestore."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
                Edit in Store Setup Wizard
              </Button>
            }
          />
          <Card>
            <CardBody className="pt-0 grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#525866]">Storefront Name</p>
                <p className="text-base font-semibold text-[#0D0F12]">
                  {storeDraft?.storeName.trim() || 'Untitled Store Draft'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#525866]">Subdomain Reserved</p>
                <p className="text-sm font-mono text-[#0D0F12]">
                  {(storeDraft?.storeSlug || 'your-store')}.hustlehub.app
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#525866]">Subscription Plan</p>
                <Badge tone={isStorePublished ? 'emerald' : 'yellow'}>
                  {savedPlanName} ({isStorePublished ? 'Sandbox Active' : 'Not Activated'})
                </Badge>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#525866]">Publication Status</p>
                <Badge tone={isStorePublished ? 'emerald' : 'neutral'}>
                  {isStorePublished ? 'Active Sandbox Storefront' : 'Private Draft'}
                </Badge>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeSection === 'products' && (
        <Card>
          <CardHeader
            title="Active Store Product Catalog"
            description="Live catalog eligibility (Starter + Pro vs. Pro Only) including Demo Listings and approved suppliers"
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/marketplace')}>
                Open Full Marketplace
              </Button>
            }
          />
          <CardBody>
            {overviewLoading && catalogProducts.length === 0 ? (
              <LoadingState rows={4} label="Loading active product catalog..." />
            ) : catalogProducts.length === 0 ? (
              <EmptyState
                icon={<Package className="w-5 h-5" />}
                title="No active catalog items loaded"
                description="Visit Marketplace to browse Starter and Pro products."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Product</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Plan Access</th>
                      <th className="py-2.5 pr-4">Source</th>
                      <th className="py-2.5 pr-4 text-right">Supply Cost</th>
                      <th className="py-2.5 pr-4 text-right">Your Selling Price</th>
                      <th className="py-2.5">Eligibility</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {catalogProducts.map((product) => {
                      const sellingKobo = computeResellerPriceKobo({
                        supplierCostKobo: product.supplierCostKobo,
                        markupPercent: storeDraft?.defaultMarkupPercent ?? 50,
                        planId: activePlanId,
                        overrideNaira: storeDraft?.productPriceOverrides?.[product.productId],
                      });
                      return (
                        <tr key={product.productId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4 font-medium text-[#0D0F12]">{product.name}</td>
                          <td className="py-3 pr-4 text-xs text-[#525866]">{product.category}</td>
                          <td className="py-3 pr-4">
                            <Badge tone={product.subscriptionEligibility === 'starter_and_pro' ? 'yellow' : 'navy'}>
                              {product.subscriptionEligibility === 'starter_and_pro' ? 'Starter + Pro' : 'Pro'}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4">
                            <Badge tone={product.isDemoData ? 'neutral' : 'emerald'}>
                              {product.isDemoData ? 'Demo Listing' : 'Approved Supplier'}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#525866]">
                            {formatKoboAsNaira(product.supplierCostKobo)}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium text-[#0D0F12]">
                            {formatKoboAsNaira(sellingKobo)}
                          </td>
                          <td className="py-3">
                            <Badge tone={product.eligibleForCaller ? 'emerald' : 'neutral'}>
                              {product.eligibleForCaller ? 'Unlocked' : 'Pro Required'}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {activeSection === 'orders' && (
        <div className="space-y-6">
          <PageHeader
            kicker="M5 Order Management & Integer Kobo Ledger"
            title="Store Orders & Fulfilment Desk"
            description="Track customer purchases, frozen kobo cost/fee/earnings snapshots, fulfilment status transitions, and sandbox refund requests. Refunded orders are strictly excluded from completed earnings."
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />}
                  onClick={() => void loadResellerOrders()}
                >
                  Refresh
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/orders')}>
                  Place Sandbox Test Order
                </Button>
              </div>
            }
          />

          {orderFeedback && (
            <Alert tone={orderFeedback.tone} title="Order Ledger Update">
              {orderFeedback.text}
            </Alert>
          )}

          {/* Real Kobo Ledger KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card padding="md">
              <span className="text-xs font-semibold text-[#525866]">Completed Gross Sales</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(ordersSummary?.completedSalesKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                {ordersSummary?.completedOrders ?? 0} completed orders (Sandbox)
              </p>
            </Card>

            <Card padding="md">
              <span className="text-xs font-semibold text-[#525866]">Supply Cost &amp; Fees</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(
                  (ordersSummary?.completedCostKobo ?? 0) + (ordersSummary?.completedFeesKobo ?? 0),
                )}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                Cost {formatKoboAsNaira(ordersSummary?.completedCostKobo ?? 0)} · Fee{' '}
                {formatKoboAsNaira(ordersSummary?.completedFeesKobo ?? 0)}
              </p>
            </Card>

            <Card tone="dark" padding="md">
              <span className="text-xs font-semibold text-[#D1D5DB]">Completed Net Earnings</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                {formatKoboAsNaira(ordersSummary?.completedNetEarningsKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#D1D5DB]">Excludes refunded &amp; failed orders</p>
            </Card>

            <Card padding="md">
              <span className="text-xs font-semibold text-[#525866]">Refunded / Failed</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(ordersSummary?.refundedAmountKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                {ordersSummary?.refundedOrders ?? 0} refunded · {ordersSummary?.failedOrders ?? 0} failed
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Persisted Store Orders"
              description="Existing order records remain readable even if a subscription expires."
            />
            <CardBody className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'processing', label: 'Processing' },
                      { id: 'completed', label: 'Completed' },
                      { id: 'failed', label: 'Failed' },
                      { id: 'refunded', label: 'Refunded' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderStatusFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        orderStatusFilter === tab.id
                          ? 'bg-[#0D0F12] text-white'
                          : 'bg-[#F8F8F6] text-[#525866] hover:text-[#0D0F12]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="w-full md:w-64">
                  <Input
                    label=""
                    placeholder="Search order ID, buyer, product..."
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    leftAdornment={<Search className="w-3.5 h-3.5" />}
                  />
                </div>
              </div>

              {ordersLoading ? (
                <LoadingState rows={3} label="Loading persisted store orders..." />
              ) : filteredRealOrders.length === 0 ? (
                <EmptyState
                  icon={<Receipt className="w-5 h-5" />}
                  title="No persisted sandbox orders match this filter"
                  description="Place a sandbox test order on Customer Checkout to test payment verification, fulfilment lifecycle transitions, and immutable kobo earnings."
                  action={
                    <Button variant="primary" size="sm" onClick={() => navigate('/orders')}>
                      Go to Customer Checkout
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                        <th className="py-2.5 pr-4">Order ID</th>
                        <th className="py-2.5 pr-4">Customer &amp; Product</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4 text-right">Total Paid</th>
                        <th className="py-2.5 pr-4 text-right">Net Margin</th>
                        <th className="py-2.5 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0] text-sm">
                      {filteredRealOrders.map((ord) => (
                        <tr key={ord.orderId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12] whitespace-nowrap">
                            {ord.orderId}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-[#0D0F12]">
                              {ord.customerName} · {ord.quantity}× {ord.productName}
                            </p>
                            <p className="text-xs text-[#525866]">
                              {ord.customerEmail} · {ord.category}
                            </p>
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <Badge
                              tone={
                                ord.orderStatus === 'completed' || ord.orderStatus === 'fulfilled'
                                  ? 'emerald'
                                  : ord.orderStatus === 'failed'
                                    ? 'red'
                                    : ord.orderStatus === 'refunded'
                                      ? 'neutral'
                                      : 'yellow'
                              }
                            >
                              {ord.orderStatus}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#0D0F12]">
                            {formatKoboAsNaira(ord.totalAmountKobo)}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#065F46]">
                            +{formatKoboAsNaira(ord.resellerEarningsKobo)}
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedRealOrder(ord)}
                            >
                              Manage
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>

        </div>
      )}

      {activeSection === 'customers' && <CustomersSection />}

      {activeSection === 'marketing' && (
        <MarketingSection onNavigateSection={handleSelectSection} />
      )}

      {activeSection === 'tracking-links' && <TrackingLinksSection />}

      {activeSection === 'referrals' && <ReferralsSection />}

      {activeSection === 'store-notice' && <StoreNoticeSection />}

      {(activeSection === 'money' || activeSection === 'wallet') && (
        <MoneySection
          onNavigateTransactions={() => handleSelectSection('transactions')}
          onNavigateWithdrawals={() => handleSelectSection('withdrawals')}
        />
      )}

      {activeSection === 'transactions' && <TransactionsSection />}

      {activeSection === 'withdrawals' && <WithdrawalsSection />}

      {activeSection === 'analytics' && (
        <AnalyticsSection onNavigateSection={handleSelectSection} />
      )}

      {activeSection === 'smart-profit-engine' && <SmartProfitEngineSection />}

      {activeSection === 'settings' && (
        <Card>
          <CardHeader
            title="Account & Store Settings"
            description="Your Firebase-authenticated account and saved store draft settings"
          />
          <CardBody className="space-y-4 max-w-xl">
            <Input
              label="Account Owner Name"
              readOnly
              value={userProfile?.fullName || firebaseUser?.displayName || ''}
              helperText="Synced from your verified HUSTLE HUB account"
            />
            <Input
              label="Verified Email Address"
              type="email"
              readOnly
              value={userProfile?.email || firebaseUser?.email || ''}
            />
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={() => navigate('/onboarding')}>
                Edit Storefront in Wizard
              </Button>
              <Button variant="highlight" onClick={() => navigate('/checkout')}>
                Manage Sandbox Subscription
              </Button>
              <Button variant="outline" onClick={() => handleSelectSection('overview')}>
                Back to Overview
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Persisted M5 Order Lifecycle & Frozen Kobo Snapshot Modal */}
      <Modal
        isOpen={Boolean(selectedRealOrder)}
        onClose={() => {
          setSelectedRealOrder(null);
          setResellerRefundReason('');
        }}
        title={selectedRealOrder ? `Order ${selectedRealOrder.orderId}` : 'Order Details'}
        description={
          selectedRealOrder
            ? `${selectedRealOrder.productName} · ${selectedRealOrder.customerName}`
            : ''
        }
        footer={
          <Button variant="primary" size="sm" onClick={() => setSelectedRealOrder(null)}>
            Close
          </Button>
        }
      >
        {selectedRealOrder && (
          <div className="space-y-4 text-sm">
            <div className="divide-y divide-[#E5E5E0] text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Order / Payment / Fulfilment</span>
                <span className="font-mono font-semibold text-[#0D0F12]">
                  {selectedRealOrder.orderStatus} · {selectedRealOrder.paymentStatus} ·{' '}
                  {selectedRealOrder.fulfilmentStatus}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Frozen Unit Selling Price</span>
                <span className="font-mono tabular-nums text-[#0D0F12]">
                  {formatKoboAsNaira(selectedRealOrder.unitSellingPriceKobo)} ×{' '}
                  {selectedRealOrder.quantity}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Gross Customer Total</span>
                <span className="font-mono font-bold tabular-nums text-[#0D0F12]">
                  {formatKoboAsNaira(selectedRealOrder.totalAmountKobo)}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Frozen Supplier Cost</span>
                <span className="font-mono tabular-nums text-[#525866]">
                  -{formatKoboAsNaira(selectedRealOrder.totalCostKobo)}
                </span>
              </div>
              {(() => {
                const feeBreakdown = getOrderFeeBreakdownKobo(selectedRealOrder);
                if (feeBreakdown.isOptionAOrder) {
                  return (
                    <>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#525866]">
                          HUSTLE HUB Platform Fee ({selectedRealOrder.platformFeeRateBps / 100}%)
                        </span>
                        <span className="font-mono tabular-nums text-[#525866]">
                          -{formatKoboAsNaira(feeBreakdown.platformFeeKobo)}
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#525866]">
                          Paystack Gateway Fee {feeBreakdown.gatewayFeeEstimated ? '(Sandbox Estimate)' : ''}
                        </span>
                        <span className="font-mono tabular-nums text-[#525866]">
                          -{formatKoboAsNaira(feeBreakdown.gatewayFeeKobo)}
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#525866]">Total Fees Deducted from Margin</span>
                        <span className="font-mono font-semibold tabular-nums text-[#0D0F12]">
                          -{formatKoboAsNaira(feeBreakdown.totalFeesKobo)}
                        </span>
                      </div>
                    </>
                  );
                }
                return (
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">
                      Historical Frozen Fee ({selectedRealOrder.platformFeeRateBps / 100}% legacy snapshot)
                    </span>
                    <span className="font-mono tabular-nums text-[#525866]">
                      -{formatKoboAsNaira(selectedRealOrder.feeKobo)}
                    </span>
                  </div>
                );
              })()}
              <div className="py-2 flex justify-between bg-[#FEFCE8] -mx-2 px-2 rounded">
                <span className="font-bold text-[#0D0F12]">Net Reseller Earnings</span>
                <span className="font-mono font-extrabold tabular-nums text-[#065F46]">
                  {formatKoboAsNaira(selectedRealOrder.resellerEarningsKobo)}
                </span>
              </div>
              {selectedRealOrder.fulfilmentReference && (
                <div className="py-2 flex justify-between">
                  <span className="text-[#525866]">Fulfilment Reference</span>
                  <span className="font-mono text-[#0D0F12]">
                    {selectedRealOrder.fulfilmentReference}
                  </span>
                </div>
              )}
            </div>

            {/* Lifecycle Action Buttons */}
            <div className="flex flex-wrap gap-2">
              {selectedRealOrder.orderStatus === 'pending_payment' && (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={orderActionBusy}
                    onClick={() =>
                      void handleVerifyRealOrderPayment(selectedRealOrder.orderId, 'paid')
                    }
                  >
                    Verify Sandbox Paid
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={orderActionBusy}
                    onClick={() =>
                      void handleVerifyRealOrderPayment(selectedRealOrder.orderId, 'failed')
                    }
                  >
                    Mark Payment Failed
                  </Button>
                </>
              )}
              {selectedRealOrder.orderStatus === 'paid' && (
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={orderActionBusy}
                  onClick={() =>
                    void handleTransitionRealOrder(selectedRealOrder.orderId, 'processing')
                  }
                >
                  Start Processing
                </Button>
              )}
              {selectedRealOrder.orderStatus === 'processing' && (
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={orderActionBusy}
                  onClick={() =>
                    void handleTransitionRealOrder(selectedRealOrder.orderId, 'fulfilled')
                  }
                >
                  Issue Sandbox Fulfilment
                </Button>
              )}
              {selectedRealOrder.orderStatus === 'fulfilled' && (
                <Button
                  size="sm"
                  variant="highlight"
                  isLoading={orderActionBusy}
                  onClick={() =>
                    void handleTransitionRealOrder(selectedRealOrder.orderId, 'completed')
                  }
                >
                  Mark Completed
                </Button>
              )}
              {(selectedRealOrder.orderStatus === 'paid' ||
                selectedRealOrder.orderStatus === 'processing') && (
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={orderActionBusy}
                  onClick={() =>
                    void handleTransitionRealOrder(selectedRealOrder.orderId, 'failed')
                  }
                >
                  Mark Failed
                </Button>
              )}
            </div>

            {isOrderEligibleForRefund(selectedRealOrder) && (
              <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3 space-y-2">
                <p className="text-xs font-bold text-[#0D0F12] flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" /> Request Sandbox Refund
                </p>
                <Input
                  label="Refund reason"
                  value={resellerRefundReason}
                  onChange={(e) => setResellerRefundReason(e.target.value)}
                  placeholder="Customer cancellation or failed external delivery..."
                />
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={orderActionBusy}
                  onClick={() => void handleResellerRequestRefund(selectedRealOrder.orderId)}
                >
                  Submit Refund Request
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
