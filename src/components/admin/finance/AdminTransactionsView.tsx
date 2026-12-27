import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, RefreshCw, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminFinanceTransactionDetailResponse,
  AdminFinanceTransactionRow,
  AdminFinanceTransactionsListResponse,
  FinanceSourceType,
} from '../../../lib/adminFinance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import { AdminTransactionDetailDrawer } from './AdminTransactionDetailDrawer';
import {
  financeStatusTone,
  formatFinanceDate,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminTransactionsViewProps {
  getIdToken: () => Promise<string | null>;
}

export function AdminTransactionsView({ getIdToken }: AdminTransactionsViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [sourceType, setSourceType] = useState<'all' | FinanceSourceType>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminFinanceTransactionRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminFinanceTransactionDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (sourceType !== 'all') params.set('sourceType', sourceType);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminFinanceTransactionsListResponse>(
        `/api/v1/admin/finance/transactions?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transactions directory.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, sourceType, statusFilter, fromDate, toDate, activeCursor]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const openDetail = async (row: AdminFinanceTransactionRow) => {
    setSelectedKey(`${row.sourceType}:${row.id}`);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminFinanceTransactionDetailResponse>(
        `/api/v1/admin/finance/transactions/${encodeURIComponent(row.sourceType)}/${encodeURIComponent(row.id)}`,
        { idToken: token },
      );
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load transaction details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(searchInput.trim());
    resetPagination();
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
        title="Transactions"
        description="Read-only directory across orders, subscription payments, refunds, withdrawals, and ledger entries using stored historical fee snapshots."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadTransactions()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12] flex flex-wrap items-center gap-2">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong>SANDBOX · READ-ONLY</strong> — Manual payment confirmation, refunds, status
          overrides, and editing are disabled. Default &ldquo;All&rdquo; view excludes duplicate
          ledger mirror rows; select &ldquo;Raw Ledger Entries&rdquo; to inspect double-entry
          postings.
        </span>
      </div>

      {/* Filters */}
      <Card padding="md">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="admin-tx-search"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Search reference, user, email, order ID, or withdrawal ID
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-tx-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. HH-, ord_, user@example.com"
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer shrink-0"
            >
              Search
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="admin-tx-source"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Transaction Type
              </label>
              <select
                id="admin-tx-source"
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value as 'all' | FinanceSourceType);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                <option value="all">All (De-duplicated)</option>
                <option value="order">Order Payments</option>
                <option value="subscription_payment">Subscription Payments</option>
                <option value="refund">Refund Requests</option>
                <option value="withdrawal">Withdrawals</option>
                <option value="ledger_entry">Raw Ledger Entries</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-tx-status"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Status
              </label>
              <select
                id="admin-tx-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                <option value="all">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="successful">Successful</option>
                <option value="completed">Completed</option>
                <option value="posted">Posted</option>
                <option value="pending">Pending</option>
                <option value="pending_review">Pending Review</option>
                <option value="requested">Requested</option>
                <option value="failed">Failed</option>
                <option value="expired">Expired</option>
                <option value="refunded">Refunded</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-tx-from"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                From Date
              </label>
              <input
                id="admin-tx-from"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-tx-to"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                To Date
              </label>
              <input
                id="admin-tx-to"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Failed to load transactions">
          {error}
        </Alert>
      )}

      {truncated && (
        <Alert tone="warning" title="Results may be incomplete">
          Scan cap ({scanCap} docs/collection) reached for:{' '}
          <span className="font-mono">{truncatedSources.join(', ')}</span>.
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
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#0D0F12]">No matching transactions found</p>
              <p className="mt-1 text-xs text-[#525866]">
                No financial records matched your current filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Reference</th>
                    <th className="py-2.5 pr-4 font-semibold">Type</th>
                    <th className="py-2.5 pr-4 font-semibold">User / Reseller</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Amount</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">Provider</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Platform Fee</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Gateway Fee</th>
                    <th className="py-2.5 pr-4 font-semibold">Date</th>
                    <th className="py-2.5 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={`${row.sourceType}:${row.id}`} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap">
                        {row.reference}
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                        {humanizeFinanceLabel(row.transactionType)}
                      </td>
                      <td className="py-2.5 pr-4 max-w-[180px]">
                        <p className="text-[#0D0F12] truncate">{row.userDisplayName || '—'}</p>
                        {row.userEmail && (
                          <p className="text-[11px] text-[#525866] truncate">{row.userEmail}</p>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.amountKobo)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={financeStatusTone(row.status)}>
                          {humanizeFinanceLabel(row.status)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                        {humanizeFinanceLabel(row.paymentProvider)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                        {row.recordedPlatformFeeKobo !== null
                          ? formatKoboAsNaira(row.recordedPlatformFeeKobo)
                          : row.feeSnapshotMode === 'legacy_single_fee'
                            ? 'Legacy'
                            : '—'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                        {row.recordedGatewayFeeKobo !== null
                          ? `${formatKoboAsNaira(row.recordedGatewayFeeKobo)}${row.gatewayFeeEstimated ? '*' : ''}`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap tabular-nums">
                        {formatFinanceDate(row.occurredAt)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openDetail(row)}
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[10px] text-[#525866]">
                * Gateway fee snapshots marked with * are sandbox Paystack estimates recorded at
                order creation.
              </p>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} matching record
              {totalMatched === 1 ? '' : 's'}
              {truncated ? ' (scan capped)' : ''} · Page {pageIndex + 1}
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

      <AdminTransactionDetailDrawer
        open={selectedKey !== null}
        onClose={() => {
          setSelectedKey(null);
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
