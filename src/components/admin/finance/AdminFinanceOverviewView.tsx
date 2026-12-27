import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type { AdminFinanceOverviewResponse } from '../../../lib/adminFinance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import {
  financeStatusTone,
  formatFinanceDateTime,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminFinanceOverviewViewProps {
  getIdToken: () => Promise<string | null>;
}

function formatAxisNaira(kobo: number): string {
  const naira = kobo / 100;
  if (Math.abs(naira) >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(1)}M`;
  if (Math.abs(naira) >= 1_000) return `₦${(naira / 1_000).toFixed(0)}k`;
  return `₦${Math.round(naira)}`;
}

export function AdminFinanceOverviewView({ getIdToken }: AdminFinanceOverviewViewProps) {
  const [fromInput, setFromInput] = useState('');
  const [toInput, setToInput] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [data, setData] = useState<AdminFinanceOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const qs = params.toString();
      const res = await apiRequest<AdminFinanceOverviewResponse>(
        `/api/v1/admin/finance/overview${qs ? `?${qs}` : ''}`,
        { idToken: token },
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load financial overview.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, fromDate, toDate]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleApplyDates = (e: React.FormEvent) => {
    e.preventDefault();
    setFromDate(fromInput);
    setToDate(toInput);
  };

  const handleClearDates = () => {
    setFromInput('');
    setToInput('');
    setFromDate('');
    setToDate('');
  };

  const m = data?.metrics;

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Financial Overview"
        description="Read-only view separating HUSTLE HUB platform revenue from gross marketplace order volume and reseller earnings."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadOverview()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12]">
        <span className="font-semibold">SANDBOX ENVIRONMENT</span> — Zero live payments or payouts
        have been executed. Platform fees reflect posted <span className="font-mono">ledgerTransactions</span>{' '}
        (2.5% configured rate); gateway fee allocations are sandbox estimates until live Paystack
        settlement webhooks are connected.
      </div>

      {/* Date Filter Bar */}
      <Card padding="md">
        <form
          onSubmit={handleApplyDates}
          className="flex flex-wrap items-end gap-3"
        >
          <div>
            <label
              htmlFor="finance-from-date"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              From date
            </label>
            <input
              id="finance-from-date"
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>
          <div>
            <label
              htmlFor="finance-to-date"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              To date
            </label>
            <input
              id="finance-to-date"
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer"
          >
            Apply Range
          </button>
          {(fromDate || toDate || fromInput || toInput) && (
            <Button type="button" variant="outline" size="sm" onClick={handleClearDates}>
              Clear
            </Button>
          )}
          {data && (
            <span className="ml-auto text-[11px] text-[#525866] tabular-nums">
              {fromDate || toDate
                ? `Filtered: ${fromDate || 'start'} to ${toDate || 'today'}`
                : 'All scanned sandbox records'}
            </span>
          )}
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Unable to load financial overview">
          {error}
        </Alert>
      )}

      {data?.meta.truncated && (
        <Alert tone="warning" title="Partial financial totals displayed">
          Scan cap ({data.meta.scanCapPerCollection} docs/collection) reached for:{' '}
          <span className="font-mono">{data.meta.truncatedSources.join(', ')}</span>. Totals and
          charts reflect scanned records only and must not be treated as complete lifetime totals.
        </Alert>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
          ))}
        </div>
      ) : data && m ? (
        <>
          {/* Platform Revenue vs Transaction Volume Separation */}
          <section className="space-y-2.5" aria-labelledby="finance-revenue-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="finance-revenue-heading" className="text-xs font-semibold text-[#0D0F12]">
                Platform Revenue vs. Gross Transaction Volume
              </h2>
              <p className="text-[11px] text-[#525866]">
                Pending, failed, and expired payments are excluded from revenue. Reseller earnings
                are shown separately below.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Platform Revenue (Sandbox Combined)
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.combinedPlatformRevenueKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866]">
                  Platform fees + settled subscriptions
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Subscription Revenue (Settled)
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.subscriptionRevenueKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866] tabular-nums">
                  {m.subscriptionSuccessfulCount} successful · {m.subscriptionPendingCount} pending
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Recorded Platform Fee Revenue
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.recordedPlatformFeesKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866]">
                  Posted ledger net of reversals ({(data.platformFeeRateBps / 100).toFixed(1)}% rate)
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Recorded Order Payment Volume (Gross)
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.recordedOrderPaymentVolumeKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866] tabular-nums">
                  Not HUSTLE HUB revenue · {m.recordedOrderCount} ledger order
                  {m.recordedOrderCount === 1 ? '' : 's'}
                </p>
              </Card>
            </div>
          </section>

          {/* Fees, Reseller Liabilities & Withdrawals */}
          <section className="space-y-2.5" aria-labelledby="finance-liabilities-heading">
            <h2 id="finance-liabilities-heading" className="text-xs font-semibold text-[#0D0F12]">
              Fees, Reseller Earnings &amp; Withdrawal Activity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Recorded Gateway Fees (Estimated)
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.recordedGatewayFeesKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#92400E]">
                  Estimated sandbox allocation (not live settled)
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Pending Withdrawal Requests
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.pendingWithdrawalsKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866] tabular-nums">
                  {m.pendingWithdrawalsCount} active request
                  {m.pendingWithdrawalsCount === 1 ? '' : 's'}
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Completed Withdrawals (Sandbox)
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {formatKoboAsNaira(m.completedWithdrawalsKobo)}
                </p>
                <p className="mt-1 text-[11px] text-[#525866] tabular-nums">
                  {m.completedWithdrawalsCount} completed · {m.failedOrRejectedWithdrawalsCount}{' '}
                  failed/rejected
                </p>
              </Card>

              <Card padding="md">
                <p className="text-[11px] font-medium text-[#525866]">
                  Failed / Expired Payments
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-[#0D0F12] tabular-nums">
                  {m.failedOrdersCount + m.subscriptionFailedCount + m.subscriptionExpiredCount}
                </p>
                <p className="mt-1 text-[11px] text-[#525866] tabular-nums">
                  {m.failedOrdersCount} orders · {m.subscriptionFailedCount} failed subs ·{' '}
                  {m.subscriptionExpiredCount} expired subs
                </p>
              </Card>
            </div>
            <div className="rounded-xl border border-[#E5E5E0] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-[#0D0F12]">
                  Reseller Earnings Liability (Excluded from HUSTLE HUB Revenue)
                </p>
                <p className="text-[11px] text-[#525866]">
                  Derived from posted ledger accounts net of refund reversals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums">
                <span>
                  <span className="text-[#525866]">Available:</span>{' '}
                  <strong className="text-[#0D0F12]">
                    {formatKoboAsNaira(m.recordedResellerAvailableKobo)}
                  </strong>
                </span>
                <span>
                  <span className="text-[#525866]">Pending:</span>{' '}
                  <strong className="text-[#0D0F12]">
                    {formatKoboAsNaira(m.recordedResellerPendingKobo)}
                  </strong>
                </span>
                <span>
                  <span className="text-[#525866]">Reserved:</span>{' '}
                  <strong className="text-[#0D0F12]">
                    {formatKoboAsNaira(m.recordedResellerReservedKobo)}
                  </strong>
                </span>
                <span>
                  <span className="text-[#525866]">Supplier Costs:</span>{' '}
                  <strong className="text-[#0D0F12]">
                    {formatKoboAsNaira(m.recordedSupplierCostsKobo)}
                  </strong>
                </span>
              </div>
            </div>
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardBody>
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-1">
                  Daily Platform Revenue &amp; Order Volume
                </h3>
                <p className="text-[11px] text-[#525866] mb-4">
                  Recorded ledger clearing, settled subscriptions, and platform fees (sandbox NGN).
                </p>
                {data.charts.dailyFinancialTrend.length === 0 ? (
                  <div className="h-56 flex items-center justify-center rounded-lg border border-dashed border-[#E5E5E0] text-xs text-[#525866]">
                    No posted financial activity in the selected range.
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.charts.dailyFinancialTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} />
                        <YAxis
                          tickFormatter={formatAxisNaira}
                          tick={{ fontSize: 11, fill: '#525866' }}
                          width={56}
                        />
                        <Tooltip
                          formatter={(val: unknown) =>
                            formatKoboAsNaira(typeof val === 'number' ? val : 0)
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar
                          dataKey="orderVolumeKobo"
                          name="Order Volume"
                          fill="#9CA3AF"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="subscriptionRevenueKobo"
                          name="Sub Revenue"
                          fill="#0D0F12"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="platformFeesKobo"
                          name="Platform Fees"
                          fill="#FDE047"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-1">
                  Payment &amp; Withdrawal Status Breakdown
                </h3>
                <p className="text-[11px] text-[#525866] mb-4">
                  Recorded sandbox amounts grouped by lifecycle status.
                </p>
                {data.charts.paymentStatusBreakdown.length === 0 &&
                data.charts.withdrawalStatusBreakdown.length === 0 ? (
                  <div className="h-56 flex items-center justify-center rounded-lg border border-dashed border-[#E5E5E0] text-xs text-[#525866]">
                    No payment or withdrawal status records in the selected range.
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          ...data.charts.paymentStatusBreakdown,
                          ...data.charts.withdrawalStatusBreakdown,
                        ]}
                        layout="vertical"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" horizontal={false} />
                        <XAxis
                          type="number"
                          tickFormatter={formatAxisNaira}
                          tick={{ fontSize: 11, fill: '#525866' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#0D0F12' }}
                          width={126}
                        />
                        <Tooltip
                          formatter={(val: unknown) =>
                            formatKoboAsNaira(typeof val === 'number' ? val : 0)
                          }
                        />
                        <Bar dataKey="amountKobo" name="Amount" radius={[0, 4, 4, 0]}>
                          {[
                            ...data.charts.paymentStatusBreakdown,
                            ...data.charts.withdrawalStatusBreakdown,
                          ].map((entry) => (
                            <Cell key={entry.key} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Unavailable Metrics Disclosures */}
          <Card padding="md">
            <h3 className="text-xs font-semibold text-[#0D0F12] mb-2">
              Unavailable Metrics &amp; Accounting Limitations
            </h3>
            <ul className="space-y-2 text-xs">
              {data.unavailableMetrics.map((item) => (
                <li
                  key={item.key}
                  className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 border-b border-[#E5E5E0]/60 pb-2 last:border-b-0 last:pb-0"
                >
                  <span className="font-semibold text-[#0D0F12] sm:w-56 shrink-0">
                    {item.label} — Unavailable
                  </span>
                  <span className="text-[11px] text-[#525866] leading-relaxed">{item.reason}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Recent Financial Activity */}
          <Card>
            <CardBody>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-[#0D0F12]">Recent Financial Activity</h3>
                <span className="text-[11px] text-[#525866]">
                  De-duplicated business records (sandbox)
                </span>
              </div>
              {data.recentActivity.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#525866]">
                  No financial records matched your date range.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-[#525866]">
                        <th className="py-2 pr-4 font-semibold">Reference</th>
                        <th className="py-2 pr-4 font-semibold">Type</th>
                        <th className="py-2 pr-4 font-semibold">Account / Store</th>
                        <th className="py-2 pr-4 font-semibold text-right">Amount</th>
                        <th className="py-2 pr-4 font-semibold">Status</th>
                        <th className="py-2 font-semibold text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0]/70">
                      {data.recentActivity.map((item) => (
                        <tr key={`${item.sourceType}:${item.id}`} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-2 pr-4 font-mono text-[11px] text-[#0D0F12]">
                            {item.reference}
                          </td>
                          <td className="py-2 pr-4 text-[#525866] whitespace-nowrap">
                            {item.typeLabel}
                          </td>
                          <td className="py-2 pr-4 text-[#0D0F12] max-w-[180px] truncate">
                            {item.actorLabel}
                          </td>
                          <td className="py-2 pr-4 font-mono text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                            {formatKoboAsNaira(item.amountKobo)}
                          </td>
                          <td className="py-2 pr-4 whitespace-nowrap">
                            <Badge tone={financeStatusTone(item.status)}>
                              {humanizeFinanceLabel(item.status)}
                            </Badge>
                          </td>
                          <td className="py-2 font-mono text-[11px] text-[#525866] text-right whitespace-nowrap tabular-nums">
                            {formatFinanceDateTime(item.occurredAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </>
      ) : null}
    </div>
  );
}
