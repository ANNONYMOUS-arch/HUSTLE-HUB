import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  BarChart3,
  Lock,
  Megaphone,
  Package,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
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
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import {
  ANALYTICS_DATE_PRESETS,
  type AnalyticsDatePreset,
  type AnalyticsTierFilter,
  type BusinessAnalyticsReport,
  type CsvReportType,
} from '../../lib/analytics';
import { apiRequest } from '../../lib/firebase';
import { formatKoboAsNaira, type SubscriptionEntitlements } from '../../lib/payments';
import { useRouter } from '../../lib/RouterContext';
import type { DashboardSectionId } from '../layout/DashboardShell';

interface AnalyticsOverviewApiResponse {
  entitlements: SubscriptionEntitlements;
  hasProAnalytics: boolean;
  hasSmartProfitAccess: boolean;
  canExportFullReports: boolean;
  report: BusinessAnalyticsReport;
}

type AnalyticsSubTab = 'overview' | 'products' | 'customers' | 'marketing' | 'reports';

interface AnalyticsSectionProps {
  onNavigateSection?: (section: DashboardSectionId) => void;
}

function formatAxisNaira(value: number): string {
  const num = Number(value) || 0;
  if (Math.abs(num) >= 1_000_000) return `₦${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `₦${Math.round(num / 1_000)}k`;
  return `₦${Math.round(num)}`;
}

export function AnalyticsSection({ onNavigateSection }: AnalyticsSectionProps) {
  const { getIdToken } = useAuth();
  const { navigate } = useRouter();

  const [activeTab, setActiveTab] = useState<AnalyticsSubTab>('overview');
  const [preset, setPreset] = useState<AnalyticsDatePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [category, setCategory] = useState('All');
  const [tier, setTier] = useState<AnalyticsTierFilter>('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportingType, setExportingType] = useState<CsvReportType | null>(null);
  const [exportMessage, setExportMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [payload, setPayload] = useState<AnalyticsOverviewApiResponse | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const qs = new URLSearchParams({
        preset,
        category,
        tier,
      });
      if (preset === 'custom' && customStart && customEnd) {
        qs.set('startDate', customStart);
        qs.set('endDate', customEnd);
      }
      const res = await apiRequest<AnalyticsOverviewApiResponse>(
        `/api/v1/analytics/overview?${qs.toString()}`,
        { idToken: token },
      );
      setPayload(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [category, customEnd, customStart, getIdToken, preset, tier]);

  useEffect(() => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    void loadAnalytics();
  }, [loadAnalytics, preset, customStart, customEnd]);

  const handleDownloadCsv = async (reportType: CsvReportType) => {
    setExportingType(reportType);
    setExportMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const qs = new URLSearchParams({
        type: reportType,
        preset,
        category,
        tier,
      });
      if (preset === 'custom' && customStart && customEnd) {
        qs.set('startDate', customStart);
        qs.set('endDate', customEnd);
      }
      const res = await fetch(`/api/v1/reports/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        let message = `Unable to export ${reportType} report.`;
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          if (errJson.error?.message) message = errJson.error.message;
        } catch {
          // ignore non-json
        }
        throw new Error(message);
      }

      const csvText = await res.text();
      const disp = res.headers.get('content-disposition') || '';
      const match = disp.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `hustlehub-${reportType}.csv`;
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportMessage({
        tone: 'success',
        text: `Downloaded ${filename} (formula-injection protected, PII-redacted).`,
      });
    } catch (err) {
      setExportMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to export CSV report.',
      });
    } finally {
      setExportingType(null);
    }
  };

  const report = payload?.report;
  const kpis = report?.kpis;
  const hasAnyCustomerSegment = Boolean(
    report && report.charts.customerSplitSeries.some((s) => s.count > 0),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M9 Business Intelligence"
        title="Business Analytics & Reports"
        description="Store-scoped revenue, Option A margin economics, product velocity (including CODM Top-Ups when sold), customer retention, marketing attribution, and safe CSV exports."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {payload?.hasSmartProfitAccess ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  onNavigateSection
                    ? onNavigateSection('smart-profit-engine')
                    : navigate('/dashboard?section=smart-profit-engine')
                }
              >
                Open Smart Profit Engine
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/checkout?plan=pro&billing=monthly')}
              >
                Upgrade to Pro (₦18,000/mo)
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadAnalytics()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="analytics-date-preset"
              className="block text-xs font-semibold text-[#525866] mb-1"
            >
              Date Range (UTC)
            </label>
            <select
              id="analytics-date-preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AnalyticsDatePreset)}
              className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2 text-sm text-[#0D0F12]"
            >
              {ANALYTICS_DATE_PRESETS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="analytics-category-filter"
              className="block text-xs font-semibold text-[#525866] mb-1"
            >
              Category
            </label>
            <select
              id="analytics-category-filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2 text-sm text-[#0D0F12]"
            >
              <option value="All">All Categories</option>
              {(report?.filters.availableCategories ?? []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="analytics-tier-filter"
              className="block text-xs font-semibold text-[#525866] mb-1"
            >
              Product Eligibility Tier
            </label>
            <select
              id="analytics-tier-filter"
              value={tier}
              onChange={(e) => setTier(e.target.value as AnalyticsTierFilter)}
              className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2 text-sm text-[#0D0F12]"
            >
              <option value="all">All Tiers</option>
              <option value="starter_and_pro">Starter + Pro</option>
              <option value="pro_only">Pro Only</option>
            </select>
          </div>

          <div className="flex items-end">
            <div className="w-full rounded-[10px] border border-[#E5E5E0] bg-[#F8F8F6] px-3 py-2 text-xs text-[#525866]">
              <p className="font-semibold text-[#0D0F12]">Active Window</p>
              <p className="truncate">{report?.dateRange.label ?? 'Last 30 Days'}</p>
            </div>
          </div>
        </div>

        {preset === 'custom' && (
          <div className="mt-3 pt-3 border-t border-[#E5E5E0] grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <Input
              label="Start Date (UTC)"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
            <Input
              label="End Date (UTC)"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}
      </Card>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E5E0] pb-3">
        {(
          [
            { id: 'overview', label: 'Overview & Charts', icon: BarChart3 },
            { id: 'products', label: 'Product Performance', icon: Package },
            { id: 'customers', label: 'Customers', icon: Users },
            { id: 'marketing', label: 'Marketing & Referrals', icon: Megaphone },
            { id: 'reports', label: 'CSV Exports', icon: ArrowDownToLine },
          ] as Array<{
            id: AnalyticsSubTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0D0F12] text-white'
                  : 'bg-white border border-[#E5E5E0] text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <Alert tone="error" title="Analytics Error">
          {error}
        </Alert>
      )}

      {loading && !report ? (
        <LoadingState rows={5} label="Loading verified store analytics..." />
      ) : report && kpis ? (
        <>
          <Alert tone="info" title="Option A Sandbox Fee Accounting">
            {report.feePolicyNotice}
          </Alert>

          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Gross Paid Revenue</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(kpis.grossPaidRevenueKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866] tabular-nums">
                    {kpis.paidOrdersCount} paid order(s) · {kpis.totalUnitsSold} unit(s)
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Net Profit (After Fees)</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(kpis.netProfitKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866] tabular-nums">
                    {kpis.netMarginPercent}% net · Gross margin: {formatKoboAsNaira(kpis.grossResellerMarginKobo)}
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Platform + Est. Gateway Fees</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(kpis.totalFeesKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866] tabular-nums">
                    2.5%: {formatKoboAsNaira(kpis.platformFeesKobo)} · GW Est: {formatKoboAsNaira(kpis.gatewayFeesKobo)}
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Average Order Value</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(kpis.averageOrderValueKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866] tabular-nums">
                    Cost: {formatKoboAsNaira(kpis.supplierCostKobo)}
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Refund Rate</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {kpis.refundRatePercent}%
                  </p>
                  <p className="mt-1 text-xs text-[#525866] tabular-nums">
                    {kpis.refundedOrdersCount} refunded · {kpis.failedOrdersCount} failed
                  </p>
                </Card>
              </div>

              {kpis.paidOrdersCount === 0 && (
                <Card padding="md">
                  <EmptyState
                    icon={<TrendingUp className="w-6 h-6 text-[#525866]" />}
                    title="No paid customer orders in this window yet"
                    description="All KPIs remain strictly at ₦0 until real verified sandbox customer orders are completed. Charts below reflect your current 0-order baseline and tracking funnel."
                  />
                </Card>
              )}

              {/* 6 Responsive Recharts Visualizations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: Revenue vs Net Profit Trend */}
                <Card>
                  <CardHeader
                    title="1. Revenue vs Net Profit Trend"
                    description="Daily paid revenue and reseller net profit after Option A fees"
                  />
                  <CardBody>
                    <div className="h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={report.charts.revenueVsProfitSeries}
                          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} tickLine={false} />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#525866' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={formatAxisNaira}
                          />
                          <Tooltip
                            formatter={(val, name) => [
                              `₦${Number(val).toLocaleString('en-NG')}`,
                              name === 'revenueNaira' ? 'Gross Revenue' : 'Net Profit',
                            ]}
                          />
                          <Area
                            type="monotone"
                            dataKey="revenueNaira"
                            stroke="#0D0F12"
                            fill="#0D0F12"
                            fillOpacity={0.08}
                            strokeWidth={2}
                            isAnimationActive={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="netProfitNaira"
                            stroke="#CA8A04"
                            fill="#FDE047"
                            fillOpacity={0.28}
                            strokeWidth={2}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>

                {/* Chart 2: Orders & Refunds Trend */}
                <Card>
                  <CardHeader
                    title="2. Orders & Refunds Volume"
                    description="Daily paid, completed, and refunded order counts"
                  />
                  <CardBody>
                    <div className="h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={report.charts.ordersAndRefundsSeries}
                          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} tickLine={false} />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#525866' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar dataKey="paidOrders" name="Paid Orders" fill="#0D0F12" isAnimationActive={false} />
                          <Bar dataKey="completedOrders" name="Settled" fill="#059669" isAnimationActive={false} />
                          <Bar dataKey="refundedOrders" name="Refunded" fill="#DC2626" isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>

                {/* Chart 3: Category Revenue & Profit Breakdown */}
                <Card>
                  <CardHeader
                    title="3. Category Revenue & Profit Breakdown"
                    description="Paid revenue vs net profit across digital product categories"
                  />
                  <CardBody>
                    {report.charts.categoryBreakdownSeries.length === 0 ? (
                      <div className="h-64 flex items-center justify-center">
                        <p className="text-xs text-[#525866]">No category sales in this date window yet.</p>
                      </div>
                    ) : (
                      <div className="h-64 w-full min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={report.charts.categoryBreakdownSeries}
                            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                            <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#525866' }} tickLine={false} />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#525866' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={formatAxisNaira}
                            />
                            <Tooltip
                              formatter={(val, name) => [
                                `₦${Number(val).toLocaleString('en-NG')}`,
                                name === 'grossRevenueNaira' ? 'Gross Revenue' : 'Net Profit',
                              ]}
                            />
                            <Legend wrapperStyle={{ fontSize: '12px' }} />
                            <Bar
                              dataKey="grossRevenueNaira"
                              name="Gross Revenue"
                              fill="#0D0F12"
                              isAnimationActive={false}
                            />
                            <Bar
                              dataKey="netProfitNaira"
                              name="Net Profit"
                              fill="#CA8A04"
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardBody>
                </Card>

                {/* Chart 4: Top Product Margin % */}
                <Card>
                  <CardHeader
                    title="4. Product Net Margin % Comparison"
                    description="Net margin percentage on sold SKUs after wholesale cost & Option A fees"
                  />
                  <CardBody>
                    {report.charts.productMarginSeries.length === 0 ? (
                      <div className="h-64 flex items-center justify-center">
                        <p className="text-xs text-[#525866]">No sold products to compare in this window yet.</p>
                      </div>
                    ) : (
                      <div className="h-64 w-full min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={report.charts.productMarginSeries}
                            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                            <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#525866' }} tickLine={false} />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#525866' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => `${v}%`}
                            />
                            <Tooltip formatter={(val) => [`${val}%`, 'Net Margin %']} />
                            <Bar dataKey="marginPercent" name="Net Margin %" fill="#0D0F12" isAnimationActive={false} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardBody>
                </Card>

                {/* Chart 5: Customer Split (New vs Returning) */}
                <Card>
                  <CardHeader
                    title="5. Customer Split: New vs Returning"
                    description="Buyer segments derived strictly from your store orders"
                  />
                  <CardBody>
                    {!hasAnyCustomerSegment ? (
                      <div className="h-64 flex items-center justify-center">
                        <p className="text-xs text-[#525866]">No paid customer cohorts recorded in this window yet.</p>
                      </div>
                    ) : (
                      <div className="h-64 w-full min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={report.charts.customerSplitSeries}
                              dataKey="count"
                              nameKey="segment"
                              cx="50%"
                              cy="50%"
                              innerRadius={48}
                              outerRadius={78}
                              paddingAngle={3}
                              isAnimationActive={false}
                            >
                              {report.charts.customerSplitSeries.map((entry, idx) => (
                                <Cell
                                  key={entry.segment}
                                  fill={idx === 0 ? '#0D0F12' : '#CA8A04'}
                                />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend wrapperStyle={{ fontSize: '12px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardBody>
                </Card>

                {/* Chart 6: Marketing Attribution Funnel */}
                <Card>
                  <CardHeader
                    title="6. Marketing Attribution Funnel"
                    description="Deduplicated campaign visits, attributed paid orders, and qualified referrals"
                  />
                  <CardBody>
                    <div className="h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={report.charts.marketingFunnelSeries}
                          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                          <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#525866' }} tickLine={false} />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#525866' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Bar dataKey="count" name="Count" fill="#0D0F12" isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <Card>
              <CardHeader
                title="Product Performance Analytics"
                description="Unit economics, Option A platform & estimated gateway fees, refund rate, and tiering across your active catalog (including CODM Top-Ups when sold)."
              />
              <CardBody className="p-0 overflow-x-auto">
                {report.productPerformance.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<Package className="w-6 h-6 text-[#525866]" />}
                      title="No products match your filter"
                      description="Adjust the category or tier filter above to inspect SKU performance."
                    />
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                        <th className="py-3 px-4 font-semibold">Product</th>
                        <th className="py-3 px-3 font-semibold">Category / Source</th>
                        <th className="py-3 px-3 font-semibold text-right">Units Sold</th>
                        <th className="py-3 px-3 font-semibold text-right">Revenue</th>
                        <th className="py-3 px-3 font-semibold text-right">Option A Fees</th>
                        <th className="py-3 px-3 font-semibold text-right">Net Profit</th>
                        <th className="py-3 px-3 font-semibold text-right">Margin</th>
                        <th className="py-3 px-3 font-semibold text-right">Refund Rate</th>
                        <th className="py-3 px-4 font-semibold">Tier</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0]">
                      {report.productPerformance.map((row) => (
                        <tr key={row.productId} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0D0F12]">{row.productName}</p>
                            <p className="text-[11px] text-[#525866] font-mono">{row.productId}</p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="text-[#0D0F12]">{row.category}</p>
                            <p className="text-[11px] text-[#525866]">
                              {row.subscriptionEligibility === 'pro_only' ? 'Pro Only' : 'Starter + Pro'} ·{' '}
                              {row.isDemoData ? 'Demo Data' : 'Approved Supplier'}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                            {row.unitsSold}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                            {formatKoboAsNaira(row.grossRevenueKobo)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#525866]">
                            {formatKoboAsNaira(row.totalFeesKobo)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0D0F12]">
                            {formatKoboAsNaira(row.netProfitKobo)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                            {row.marginPercent}%
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#525866]">
                            {row.refundRatePercent}%
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              tone={
                                row.tierLabel === 'Top Earner'
                                  ? 'emerald'
                                  : row.tierLabel === 'High Refund Risk'
                                    ? 'red'
                                    : row.tierLabel === 'Solid Performer'
                                      ? 'yellow'
                                      : 'neutral'
                              }
                            >
                              {row.tierLabel}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardBody>
            </Card>
          )}

          {activeTab === 'customers' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Unique Active Buyers</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {report.customerAnalytics.uniqueBuyers}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">
                    New: {report.customerAnalytics.newBuyers} · Returning: {report.customerAnalytics.returningBuyers}
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Repeat Purchase Rate</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {report.customerAnalytics.repeatPurchaseRatePercent}%
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">Based on lifetime store orders</p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Avg Spend / Buyer</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(report.customerAnalytics.averageSpendPerCustomerKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">Excludes refunded orders</p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Anonymized Profiles</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {report.customerAnalytics.anonymizedCustomersCount}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">M8 privacy overrides honoured</p>
                </Card>
              </div>

              <Card>
                <CardHeader
                  title="Top Store Buyers (Privacy-Preserving Analytics View)"
                  description="Customer emails are withheld here; anonymized profiles display as Anonymized Customer."
                />
                <CardBody className="p-0 overflow-x-auto">
                  {report.customerAnalytics.topCustomers.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={<Users className="w-6 h-6 text-[#525866]" />}
                        title="No customer activity in this window"
                        description="Customer analytics populate automatically once buyers verify sandbox checkout orders."
                      />
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                          <th className="py-3 px-4 font-semibold">Buyer Label</th>
                          <th className="py-3 px-3 font-semibold text-right">Paid Orders</th>
                          <th className="py-3 px-3 font-semibold text-right">Refunded</th>
                          <th className="py-3 px-3 font-semibold text-right">Net Spend</th>
                          <th className="py-3 px-4 font-semibold">Privacy Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E0]">
                        {report.customerAnalytics.topCustomers.map((c) => (
                          <tr key={c.customerKey} className="hover:bg-[#F8F8F6]/70">
                            <td className="py-3 px-4 font-semibold text-[#0D0F12]">{c.displayName}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{c.paidOrderCount}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{c.refundedOrderCount}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0D0F12]">
                              {formatKoboAsNaira(c.netSpendKobo)}
                            </td>
                            <td className="py-3 px-4">
                              <Badge tone={c.anonymized ? 'neutral' : 'emerald'}>
                                {c.anonymized ? 'Anonymized' : 'Active Cohort'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardBody>
              </Card>
            </div>
          )}

          {activeTab === 'marketing' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Unique / Total Visits</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {report.marketingAnalytics.uniqueVisits}{' '}
                    <span className="text-sm font-medium text-[#525866]">
                      / {report.marketingAnalytics.totalVisits}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">
                    QR share: {report.marketingAnalytics.qrVisitsSharePercent}%
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Attributed Paid Orders</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {report.marketingAnalytics.attributedOrdersCount}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">
                    Conv. rate: {report.marketingAnalytics.attributedConversionRatePercent}%
                  </p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Attributed Paid Revenue</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(report.marketingAnalytics.attributedPaidRevenueKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">Excludes refunded orders</p>
                </Card>

                <Card padding="md">
                  <span className="text-xs font-semibold text-[#525866]">Net Referral Rewards</span>
                  <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                    {formatKoboAsNaira(report.marketingAnalytics.referralsSummary.netQualifiedRewardsKobo)}
                  </p>
                  <p className="mt-1 text-xs text-[#525866]">
                    {report.marketingAnalytics.referralsSummary.qualifiedCount} qualified ·{' '}
                    {report.marketingAnalytics.referralsSummary.reversedRefundCount} reversed
                  </p>
                </Card>
              </div>

              <Card>
                <CardHeader
                  title="Campaign & Channel Attribution Breakdown"
                  description="Links created in M8 Tracking Links & QR with duplicate-visit protection"
                />
                <CardBody className="p-0 overflow-x-auto">
                  {report.marketingAnalytics.campaignBreakdown.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={<Megaphone className="w-6 h-6 text-[#525866]" />}
                        title="No tracking campaigns yet"
                        description="Create a WhatsApp, Instagram, TikTok, or QR Print link under Tracking Links to measure attribution."
                      />
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                          <th className="py-3 px-4 font-semibold">Campaign</th>
                          <th className="py-3 px-3 font-semibold">Channel</th>
                          <th className="py-3 px-3 font-semibold text-right">Unique Visits</th>
                          <th className="py-3 px-3 font-semibold text-right">Paid Orders</th>
                          <th className="py-3 px-3 font-semibold text-right">Conv. Rate</th>
                          <th className="py-3 px-4 font-semibold text-right">Attributed Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E0]">
                        {report.marketingAnalytics.campaignBreakdown.map((c) => (
                          <tr key={c.linkId} className="hover:bg-[#F8F8F6]/70">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#0D0F12]">{c.label}</p>
                              <p className="text-[11px] text-[#525866]">{c.campaign}</p>
                            </td>
                            <td className="py-3 px-3 text-[#0D0F12]">{c.channel}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{c.uniqueVisits}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{c.attributedOrders}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{c.conversionRatePercent}%</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0D0F12]">
                              {formatKoboAsNaira(c.attributedRevenueKobo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardBody>
              </Card>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              {exportMessage && (
                <Alert tone={exportMessage.tone} title="CSV Export">
                  {exportMessage.text}
                </Alert>
              )}

              <Alert tone="info" title="Export Integrity & Privacy Guarantee">
                All CSV files match your active filter totals, prefix formula-trigger characters (=, +, -, @) for spreadsheet safety, format NGN amounts consistently, and omit customer email PII.
              </Alert>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader
                    title="Profit & Loss (P&L) Statement"
                    description="Daily revenue, Option A 2.5% platform fees, estimated Paystack fees, and net margin totals."
                    action={<Badge tone="yellow">Starter + Pro</Badge>}
                  />
                  <CardBody>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={exportingType === 'pnl'}
                      leftIcon={<ArrowDownToLine className="w-4 h-4" />}
                      onClick={() => void handleDownloadCsv('pnl')}
                    >
                      Download P&L CSV
                    </Button>
                  </CardBody>
                </Card>

                {(
                  [
                    {
                      type: 'products' as CsvReportType,
                      title: 'Product Performance Breakdown',
                      desc: 'SKU unit economics, Option A fee totals, margin %, refund rate, and Demo/Supplier tagging.',
                    },
                    {
                      type: 'marketing' as CsvReportType,
                      title: 'Marketing Attribution Report',
                      desc: 'Unique campaign visits, conversion rates, attributed revenue, and net referral payouts.',
                    },
                    {
                      type: 'customers_summary' as CsvReportType,
                      title: 'Customer Cohort Summary (PII-Redacted)',
                      desc: 'Buyer retention summary and spend cohorts with email addresses completely omitted.',
                    },
                  ]
                ).map((item) => {
                  const locked = !payload?.canExportFullReports;
                  return (
                    <Card key={item.type}>
                      <CardHeader
                        title={item.title}
                        description={item.desc}
                        action={<Badge tone={locked ? 'neutral' : 'emerald'}>Pro Plan</Badge>}
                      />
                      <CardBody className="flex items-center justify-between gap-3">
                        {locked ? (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Lock className="w-3.5 h-3.5" />}
                            onClick={() => navigate('/checkout?plan=pro&billing=monthly')}
                          >
                            Upgrade to Pro to Export
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={exportingType === item.type}
                            leftIcon={<ArrowDownToLine className="w-4 h-4" />}
                            onClick={() => void handleDownloadCsv(item.type)}
                          >
                            Download {item.type.replace('_', ' ')} CSV
                          </Button>
                        )}
                      </CardBody>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-[#525866]">
            <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            <span>
              All analytics and CSV exports are strictly store-scoped to your authenticated reseller account.
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
