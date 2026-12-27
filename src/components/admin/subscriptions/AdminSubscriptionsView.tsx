import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Alert, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminPromoRedemptionRow,
  AdminPromoRedemptionsListResponse,
  AdminSubscriptionDetailResponse,
  AdminSubscriptionPaymentRow,
  AdminSubscriptionPaymentsListResponse,
  AdminSubscriptionRow,
  AdminSubscriptionsListResponse,
} from '../../../lib/adminAnalytics';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import { AdminPaymentsTable } from './AdminPaymentsTable';
import { AdminPromoRedemptionsTable } from './AdminPromoRedemptionsTable';
import { AdminSubscriptionDetailDrawer } from './AdminSubscriptionDetailDrawer';

type SubscriptionTab = 'subscriptions' | 'payments' | 'promos';

export interface AdminSubscriptionsViewProps {
  getIdToken: () => Promise<string | null>;
}

function formatDateOnly(iso: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function AdminSubscriptionsView({ getIdToken }: AdminSubscriptionsViewProps) {
  const [activeTab, setActiveTab] = useState<SubscriptionTab>('subscriptions');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'starter' | 'pro'>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [billingFilter, setBillingFilter] = useState<'all' | 'monthly' | 'quarterly' | 'yearly'>('all');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [subs, setSubs] = useState<AdminSubscriptionRow[]>([]);
  const [payments, setPayments] = useState<AdminSubscriptionPaymentRow[]>([]);
  const [promos, setPromos] = useState<AdminPromoRedemptionRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminSubscriptionDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (planFilter !== 'all') params.set('plan', planFilter);
      if (activeTab !== 'promos' && statusFilter !== 'all') params.set('status', statusFilter);
      if (activeTab !== 'promos' && billingFilter !== 'all') {
        params.set('billingPeriod', billingFilter);
      }
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      if (activeTab === 'subscriptions') {
        const res = await apiRequest<AdminSubscriptionsListResponse>(
          `/api/v1/admin/subscriptions?${params.toString()}`,
          { idToken: token },
        );
        setSubs(res.items);
        setTotalMatched(res.totalMatched);
        setNextCursor(res.nextCursor);
        setTruncated(res.truncated);
      } else if (activeTab === 'payments') {
        const res = await apiRequest<AdminSubscriptionPaymentsListResponse>(
          `/api/v1/admin/subscription-payments?${params.toString()}`,
          { idToken: token },
        );
        setPayments(res.items);
        setTotalMatched(res.totalMatched);
        setNextCursor(res.nextCursor);
        setTruncated(res.truncated);
      } else {
        const res = await apiRequest<AdminPromoRedemptionsListResponse>(
          `/api/v1/admin/promo-redemptions?${params.toString()}`,
          { idToken: token },
        );
        setPromos(res.items);
        setTotalMatched(res.totalMatched);
        setNextCursor(res.nextCursor);
        setTruncated(res.truncated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscription records.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, activeTab, query, planFilter, statusFilter, billingFilter, activeCursor]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleTabChange = (tab: SubscriptionTab) => {
    setActiveTab(tab);
    setStatusFilter('all');
    setBillingFilter('all');
    resetPagination();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(searchInput.trim());
    resetPagination();
  };

  const openSubDetail = async (uid: string) => {
    setSelectedUid(uid);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminSubscriptionDetailResponse>(
        `/api/v1/admin/subscriptions/${encodeURIComponent(uid)}`,
        { idToken: token },
      );
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load subscription details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleNextPage = () => {
    if (!nextCursor) return;
    setCursorStack((prev) => {
      const next = prev.slice(0, pageIndex + 1);
      next.push(nextCursor);
      return next;
    });
    setPageIndex((i) => i + 1);
  };

  const handlePrevPage = () => {
    if (pageIndex === 0) return;
    setPageIndex((i) => Math.max(0, i - 1));
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Subscription Management"
        description="Read-only view of Starter and Pro subscription rosters, server-verified sandbox payment history, and 15% introductory promo redemptions."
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

      {/* Exact pricing reference strip */}
      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#0D0F12]">
        <p>
          <span className="font-semibold">Read-only · Sandbox billing</span> — Starter:{' '}
          <span className="font-mono font-semibold">₦5,000/mo</span> (1st mo ₦4,250) · Pro:{' '}
          <span className="font-mono font-semibold">₦18,000/mo</span> (1st mo ₦15,300) · 15% intro
          promo &amp; multi-month discounts unchanged.
        </p>
        <span className="text-[11px] font-mono text-[#0D0F12]/80 whitespace-nowrap shrink-0">
          Server-verified only
        </span>
      </div>

      {/* Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Subscription records view"
        className="inline-flex rounded-xl bg-white border border-[#E5E5E0] p-1 gap-1"
      >
        {(
          [
            { id: 'subscriptions', label: 'Subscriptions' },
            { id: 'payments', label: 'Payment History' },
            { id: 'promos', label: 'Promo Redemptions' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Shared Filter Toolbar */}
      <Card padding="md">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor="admin-subs-search"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Search subscriber, email, UID, or reference
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="admin-subs-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. HH-SUB- or subscriber email"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-subs-plan"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Plan
            </label>
            <select
              id="admin-subs-plan"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value as 'all' | 'starter' | 'pro');
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Plans</option>
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
            </select>
          </div>

          {activeTab !== 'promos' && (
            <div>
              <label
                htmlFor="admin-subs-status"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Status
              </label>
              <select
                id="admin-subs-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                <option value="all">All Statuses</option>
                {activeTab === 'subscriptions' ? (
                  <>
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="pending">Pending</option>
                    <option value="inactive">Inactive</option>
                  </>
                ) : (
                  <>
                    <option value="successful">Successful</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="expired">Expired</option>
                    <option value="refunded">Refunded</option>
                  </>
                )}
              </select>
            </div>
          )}

          <div className="flex gap-2">
            {activeTab !== 'promos' && (
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="admin-subs-billing"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Interval
                </label>
                <select
                  id="admin-subs-billing"
                  value={billingFilter}
                  onChange={(e) => {
                    setBillingFilter(e.target.value as 'all' | 'monthly' | 'quarterly' | 'yearly');
                    resetPagination();
                  }}
                  className="w-full h-9 px-2 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                >
                  <option value="all">All</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            )}
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer shrink-0 self-end"
            >
              Filter
            </button>
          </div>
        </form>
      </Card>

      {activeTab === 'subscriptions' && (
        <div className="space-y-3">
          {error && (
            <Alert tone="error" title="Failed to load subscriptions">
              {error}
            </Alert>
          )}
          {truncated && (
            <Alert tone="warning" title="Bounded scan active">
              Subscription rows are filtered from the bounded Firestore admin scan window.
            </Alert>
          )}

          <Card>
            <CardBody>
              {loading ? (
                <div className="space-y-2 py-2" aria-busy="true">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-10 rounded bg-[#E5E5E0]/50 animate-pulse" />
                  ))}
                </div>
              ) : subs.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-semibold text-[#0D0F12]">No subscriptions found</p>
                  <p className="mt-1 text-xs text-[#525866]">
                    Try adjusting the plan, status, billing interval, or search filters.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-[#525866]">
                        <th className="py-2.5 pr-4 font-semibold">Subscriber</th>
                        <th className="py-2.5 pr-4 font-semibold">Plan / Interval</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        <th className="py-2.5 pr-4 font-semibold">Amount</th>
                        <th className="py-2.5 pr-4 font-semibold">Period</th>
                        <th className="py-2.5 pr-4 font-semibold">Payments</th>
                        <th className="py-2.5 font-semibold text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0]/70">
                      {subs.map((row) => (
                        <tr key={row.uid} className="hover:bg-[#F8F8F6]/70">
                          <td className="py-2.5 pr-4 min-w-[190px]">
                            <p className="font-semibold text-[#0D0F12]">
                              {row.subscriberName || row.uid}
                            </p>
                            {row.subscriberEmail && (
                              <p className="text-[11px] text-[#525866] truncate">
                                {row.subscriberEmail}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-[#0D0F12] whitespace-nowrap">
                            {row.planId} · {row.billingPeriod}
                            {row.introPromoApplied && (
                              <span className="ml-1.5 text-[11px] text-[#525866]">(15% intro)</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-[#0D0F12] whitespace-nowrap">
                            {row.effectiveStatus}
                            {row.cancelAtPeriodEnd && row.effectiveStatus === 'active'
                              ? ' · cancelling'
                              : ''}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[#0D0F12] whitespace-nowrap tabular-nums">
                            {formatKoboAsNaira(row.amountKobo)}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap">
                            {formatDateOnly(row.startedAt)} → {formatDateOnly(row.expiresAt)}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[#0D0F12] tabular-nums">
                            {row.paymentCount}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void openSubDetail(row.uid)}
                            >
                              View Details
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
                <span className="text-[#525866] tabular-nums">
                  {totalMatched.toLocaleString('en-NG')} subscription
                  {totalMatched === 1 ? '' : 's'} · Page {pageIndex + 1}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                    disabled={pageIndex === 0 || loading}
                    onClick={handlePrevPage}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                    disabled={!nextCursor || loading}
                    onClick={handleNextPage}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'payments' && (
        <AdminPaymentsTable
          items={payments}
          totalMatched={totalMatched}
          pageIndex={pageIndex}
          nextCursor={nextCursor}
          truncated={truncated}
          loading={loading}
          error={error}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
        />
      )}

      {activeTab === 'promos' && (
        <AdminPromoRedemptionsTable
          items={promos}
          totalMatched={totalMatched}
          pageIndex={pageIndex}
          nextCursor={nextCursor}
          truncated={truncated}
          loading={loading}
          error={error}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
        />
      )}

      <AdminSubscriptionDetailDrawer
        open={selectedUid !== null}
        onClose={() => {
          setSelectedUid(null);
          setDetail(null);
          setDetailError(null);
        }}
        detail={detail}
        loading={detailLoading}
        error={detailError}
      />
    </div>
  );
}
