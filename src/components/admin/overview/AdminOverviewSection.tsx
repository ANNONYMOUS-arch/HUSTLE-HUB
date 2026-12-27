import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Package,
  RotateCcw,
  ShoppingCart,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert, Card, CardBody, CardHeader } from '../../../design-system';
import type { AdminOverviewResponse } from '../../../lib/adminAnalytics';
import { formatKoboAsNaira } from '../../../lib/payments';
import type { AdminSectionId } from '../navigation';
import { AdminReadinessSummary } from './AdminReadinessSummary';

export interface AdminOverviewSectionProps {
  overview: AdminOverviewResponse | null;
  loading: boolean;
  error: string | null;
  onNavigateSection: (section: AdminSectionId) => void;
}

function ChartEmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="h-[240px] flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E5E5E0] bg-[#F8F8F6]/60 px-6 text-center">
      <Activity className="w-5 h-5 text-[#525866]/70 mb-2" aria-hidden="true" />
      <p className="text-xs font-semibold text-[#0D0F12]">{title}</p>
      <p className="mt-1 text-xs text-[#525866] max-w-xs">{detail}</p>
    </div>
  );
}

function formatShortDateTime(iso: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function MetricCard({
  label,
  value,
  meta,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#525866]">{label}</span>
        <Icon className="w-4 h-4 text-[#525866] shrink-0" aria-hidden="true" />
      </div>
      <p className="mt-2 font-heading text-xl font-bold text-[#0D0F12] tabular-nums tracking-tight">
        {value}
      </p>
      <p className="mt-1 text-[11px] text-[#525866] leading-snug">{meta}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left bg-white border border-[#E5E5E0] rounded-xl p-4 hover:border-[#0D0F12]/40 transition-colors cursor-pointer"
      >
        {inner}
      </button>
    );
  }

  return <div className="bg-white border border-[#E5E5E0] rounded-xl p-4">{inner}</div>;
}

export function AdminOverviewSection({
  overview,
  loading,
  error,
  onNavigateSection,
}: AdminOverviewSectionProps) {
  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-[104px] rounded-xl bg-white border border-[#E5E5E0] p-4 animate-pulse"
          >
            <div className="h-3 w-24 rounded bg-[#E5E5E0]" />
            <div className="mt-4 h-6 w-20 rounded bg-[#E5E5E0]" />
            <div className="mt-3 h-2.5 w-32 rounded bg-[#E5E5E0]/70" />
          </div>
        ))}
      </div>
    );
  }

  if (error && !overview) {
    return (
      <Alert tone="error" title="Unable to load platform overview">
        {error}
      </Alert>
    );
  }

  if (!overview) {
    return null;
  }

  const { platform, financial, operational, charts, recentActivity, meta } = overview;

  const feeChartData = charts.platformFeeTrend.map((pt) => ({
    ...pt,
    platformFeesNaira: pt.platformFeesKobo / 100,
    gatewayFeesNaira: pt.gatewayFeesKobo / 100,
  }));

  const feeRatePercent = (financial.platformFeeRateBps / 100).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Sandbox transparency notice */}
      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-[#0D0F12] leading-relaxed">
            <span className="font-semibold">SANDBOX ENVIRONMENT</span> · Financial totals reflect
            only posted <span className="font-mono">ledgerTransactions</span> (net of refund
            reversals). Zero live bank charges or payouts occur in sandbox mode.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#0D0F12]/80 whitespace-nowrap shrink-0">
          Fee rate: {feeRatePercent}%
        </span>
      </div>

      {meta.truncatedCollections.length > 0 && (
        <Alert tone="warning" title="Bounded scan limit reached">
          Showing up to {meta.scanCapPerCollection} documents for:{' '}
          <span className="font-mono">{meta.truncatedCollections.join(', ')}</span>.
        </Alert>
      )}

      {/* Platform Overview */}
      <section aria-labelledby="admin-platform-overview-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="admin-platform-overview-heading"
            className="font-heading text-sm font-bold text-[#0D0F12]"
          >
            Platform Overview
            {meta.truncatedCollections.length > 0 ? ' (Partial — scan cap reached)' : ''}
          </h2>
          <span className="text-[11px] font-mono text-[#525866]">
            Updated {formatShortDateTime(overview.generatedAt)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard
            label="Registered Users"
            value={platform.totalUsers.toLocaleString('en-NG')}
            meta={`${platform.totalResellers} resellers · ${platform.totalStores} stores`}
            icon={Users}
            onClick={() => onNavigateSection('users')}
          />
          <MetricCard
            label="Active Subscriptions"
            value={platform.activeSubscriptions.toLocaleString('en-NG')}
            meta={`${platform.starterSubscribers} Starter · ${platform.proSubscribers} Pro`}
            icon={CreditCard}
            onClick={() => onNavigateSection('subscriptions')}
          />
          <MetricCard
            label="Orders Recorded"
            value={platform.totalOrders.toLocaleString('en-NG')}
            meta={`${platform.successfulOrders} successful · ${platform.pendingOrders} pending`}
            icon={ShoppingCart}
          />
          <MetricCard
            label="Failed Orders"
            value={platform.failedOrders.toLocaleString('en-NG')}
            meta={
              platform.failedOrders > 0
                ? 'Requires operational review'
                : 'No failed orders recorded'
            }
            icon={AlertTriangle}
          />
        </div>
      </section>

      {/* Financial Overview */}
      <section aria-labelledby="admin-financial-overview-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <h2
            id="admin-financial-overview-heading"
            className="font-heading text-sm font-bold text-[#0D0F12]"
          >
            Financial Overview (Recorded Ledger Basis
            {meta.truncatedCollections.length > 0 ? ' · Partial totals' : ''})
          </h2>
          <span className="text-[11px] text-[#525866]">
            {financial.hasLedgerData
              ? `${financial.ledgerTransactionCount} posted ledger transactions · never estimated as gross × ${feeRatePercent}%`
              : 'No posted ledger transactions yet'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <MetricCard
            label="Recorded Transaction Volume"
            value={formatKoboAsNaira(financial.recordedGrossVolumeKobo)}
            meta="Customer clearing debits (gross order ledger)"
            icon={ShoppingCart}
          />
          <MetricCard
            label="Recorded Platform Fees"
            value={formatKoboAsNaira(financial.recordedPlatformFeesKobo)}
            meta={`Net platform_fee_revenue · actual collected order revenue`}
            icon={Wallet}
          />
          <MetricCard
            label="Recorded Reseller Earnings"
            value={formatKoboAsNaira(financial.recordedResellerEarningsKobo)}
            meta={`Available ${formatKoboAsNaira(financial.recordedResellerAvailableKobo)} · Pending ${formatKoboAsNaira(financial.recordedResellerPendingKobo)}`}
            icon={Users}
          />
          <MetricCard
            label="Recorded Supplier Costs"
            value={formatKoboAsNaira(financial.recordedSupplierCostsKobo)}
            meta={`Net supplier_payable · Gateway fees ${formatKoboAsNaira(financial.recordedGatewayFeesKobo)}`}
            icon={Store}
          />
          <MetricCard
            label="Sandbox Subscription Payments"
            value={formatKoboAsNaira(financial.sandboxSubscriptionRevenueKobo)}
            meta={`${financial.sandboxSubscriptionPaymentCount} verified sandbox charges · separate from order ledger`}
            icon={CreditCard}
            onClick={() => onNavigateSection('subscriptions')}
          />
          <MetricCard
            label="Pending Refunds & Withdrawals"
            value={`${financial.pendingRefundsCount} / ${financial.pendingWithdrawalsCount}`}
            meta={`Refunds ${formatKoboAsNaira(financial.pendingRefundsKobo)} · Withdrawals ${formatKoboAsNaira(financial.pendingWithdrawalsKobo)}`}
            icon={RotateCcw}
            onClick={() => onNavigateSection('finance')}
          />
        </div>
      </section>

      {/* Operational Queues */}
      <section aria-labelledby="admin-operational-overview-heading" className="space-y-3">
        <h2
          id="admin-operational-overview-heading"
          className="font-heading text-sm font-bold text-[#0D0F12]"
        >
          Operational Queues
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'Supplier approvals',
              count: operational.pendingSupplierApprovals,
              icon: Store,
              section: 'suppliers' as AdminSectionId,
            },
            {
              label: 'Product approvals',
              count: operational.pendingProductApprovals,
              icon: Package,
              section: 'products' as AdminSectionId,
            },
            {
              label: 'Pending refunds',
              count: operational.pendingRefunds,
              icon: RotateCcw,
              section: 'refunds' as AdminSectionId,
            },
            {
              label: 'Pending withdrawals',
              count: operational.pendingWithdrawals,
              icon: Wallet,
              section: 'withdrawals' as AdminSectionId,
            },
            {
              label: 'Failed orders',
              count: operational.failedOrdersRequiringAttention,
              icon: AlertTriangle,
              section: 'refunds' as AdminSectionId,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateSection(item.section)}
                className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E5E5E0] px-4 py-3 text-left hover:border-[#0D0F12]/40 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#525866] truncate">{item.label}</p>
                  <p className="mt-1 font-heading text-lg font-bold text-[#0D0F12] tabular-nums">
                    {item.count}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Icon className="w-4 h-4 text-[#525866]" aria-hidden="true" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#525866]/60" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Control Centre Readiness Summary */}
      <AdminReadinessSummary />

      {/* Real-data Analytics Charts (4 Recharts panels) */}
      <section aria-labelledby="admin-charts-heading" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <h2 id="admin-charts-heading" className="sr-only">
          Platform analytics charts
        </h2>

        <Card>
          <CardHeader
            title="User Registration Trend"
            description="Daily new user documents recorded in Firestore."
          />
          <CardBody>
            {charts.userRegistrationTrend.length === 0 ? (
              <ChartEmptyState
                title="No registration history yet"
                detail="New user signups with timestamps will populate this chart automatically."
              />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.userRegistrationTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#525866' }}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E5E0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Users" fill="#0D0F12" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Order Activity Trend"
            description="Daily sandbox order count recorded in Firestore."
          />
          <CardBody>
            {charts.orderActivityTrend.length === 0 ? (
              <ChartEmptyState
                title="No order activity yet"
                detail="Once orders are created, daily order volume and counts appear here."
              />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.orderActivityTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#525866' }}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E5E0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="Orders"
                      stroke="#0D0F12"
                      fill="#FDE047"
                      fillOpacity={0.45}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Subscription Distribution"
            description="Effective plan and lifecycle status across all subscription records."
          />
          <CardBody>
            {charts.subscriptionDistribution.length === 0 ? (
              <ChartEmptyState
                title="No subscription records yet"
                detail="Active Starter, Pro, expired, and cancelled counts appear once subscribers exist."
              />
            ) : (
              <div className="h-[240px] w-full flex flex-col sm:flex-row items-center gap-4">
                <div className="w-full sm:w-1/2 h-[200px] sm:h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.subscriptionDistribution}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={2}
                      >
                        {charts.subscriptionDistribution.map((entry) => (
                          <Cell key={entry.key} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E5E5E0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="w-full sm:w-1/2 space-y-2 text-xs">
                  {charts.subscriptionDistribution.map((entry) => (
                    <li key={entry.key} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[#0D0F12]">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm border border-[#0D0F12]/10 shrink-0"
                          style={{ backgroundColor: entry.fill }}
                          aria-hidden="true"
                        />
                        <span>{entry.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                        {entry.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Platform Fee Trend"
            description="Posted platform_fee_revenue vs payment_processing_fee (NGN, net of reversals)."
          />
          <CardBody>
            {feeChartData.length === 0 ? (
              <ChartEmptyState
                title="No fee ledger entries yet"
                detail="Only actual posted ledger transactions generate fee series — never estimated percentages."
              />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={feeChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#525866' }} width={48} />
                    <Tooltip
                      formatter={(val) => `₦${Number(val ?? 0).toLocaleString('en-NG')}`}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E5E0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="platformFeesNaira"
                      name="Platform Fee (NGN)"
                      fill="#0D0F12"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="gatewayFeesNaira"
                      name="Gateway Fee (NGN)"
                      fill="#FDE047"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>
      </section>

      {/* Recent Admin Activity */}
      <Card>
        <CardHeader
          title="Recent Admin Activity"
          description="Latest 12 immutable audit log entries recorded in Firestore."
        />
        <CardBody>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-[#525866]">No admin audit log entries recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2 pr-4 font-semibold">Action</th>
                    <th className="py-2 pr-4 font-semibold">Resource</th>
                    <th className="py-2 pr-4 font-semibold">Summary</th>
                    <th className="py-2 font-semibold text-right whitespace-nowrap">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {recentActivity.map((log) => (
                    <tr key={log.logId}>
                      <td className="py-2.5 pr-4 font-mono text-[#0D0F12] whitespace-nowrap">
                        {log.action || 'event'}
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                        {log.resourceType}
                        {log.resourceId ? ` · ${log.resourceId}` : ''}
                      </td>
                      <td className="py-2.5 pr-4 text-[#0D0F12] min-w-[220px]">
                        {log.summary || '—'}
                      </td>
                      <td className="py-2.5 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatShortDateTime(log.createdAt)}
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
  );
}
