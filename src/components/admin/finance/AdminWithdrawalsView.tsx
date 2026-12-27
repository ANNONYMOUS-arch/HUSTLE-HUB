import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, RefreshCw, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminWithdrawalDetailResponse,
  AdminWithdrawalRow,
  AdminWithdrawalsListResponse,
} from '../../../lib/adminFinance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import { AdminWithdrawalDetailDrawer } from './AdminWithdrawalDetailDrawer';
import {
  financeStatusTone,
  formatFinanceDate,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminWithdrawalsViewProps {
  getIdToken: () => Promise<string | null>;
}

export function AdminWithdrawalsView({ getIdToken }: AdminWithdrawalsViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminWithdrawalRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [processingDateNote, setProcessingDateNote] = useState(
    'Processing date is unavailable because the withdrawals collection does not store a dedicated processedAt timestamp.',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminWithdrawalDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadWithdrawals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminWithdrawalsListResponse>(
        `/api/v1/admin/finance/withdrawals?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
      if (res.processingDateNote) setProcessingDateNote(res.processingDateNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load withdrawals directory.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, statusFilter, fromDate, toDate, activeCursor]);

  useEffect(() => {
    void loadWithdrawals();
  }, [loadWithdrawals]);

  const openDetail = async (row: AdminWithdrawalRow) => {
    setSelectedId(row.withdrawalId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminWithdrawalDetailResponse>(
        `/api/v1/admin/finance/withdrawals/${encodeURIComponent(row.withdrawalId)}`,
        { idToken: token },
      );
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load withdrawal details.');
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
        title="Withdrawals"
        description="Read-only withdrawal request directory with masked payout identifiers and linked ledger postings."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadWithdrawals()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12] flex flex-wrap items-center gap-2">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong>SANDBOX · READ-ONLY</strong> — Payout execution, approval, rejection,
          cancellation, and bank account edits are disabled in this view. Account holder names and
          numbers are masked.
        </span>
      </div>

      {/* Filters */}
      <Card padding="md">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="admin-wd-search"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Search withdrawal ID, reseller, email, or bank name
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-wd-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. wd_, reseller email, Access Bank"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="admin-wd-status"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Status
              </label>
              <select
                id="admin-wd-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                <option value="all">All Statuses</option>
                <option value="requested">Requested</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-wd-from"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Requested From
              </label>
              <input
                id="admin-wd-from"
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
                htmlFor="admin-wd-to"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Requested To
              </label>
              <input
                id="admin-wd-to"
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
        <Alert tone="error" title="Failed to load withdrawals">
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
              <p className="text-sm font-semibold text-[#0D0F12]">No matching withdrawals found</p>
              <p className="mt-1 text-xs text-[#525866]">
                No withdrawal requests matched your current filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Withdrawal ID</th>
                    <th className="py-2.5 pr-4 font-semibold">Reseller</th>
                    <th className="py-2.5 pr-4 font-semibold">Masked Payout Destination</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Gross</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Net Payout</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">Requested</th>
                    <th className="py-2.5 pr-4 font-semibold">Processed</th>
                    <th className="py-2.5 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={row.withdrawalId} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap">
                        {row.withdrawalId}
                      </td>
                      <td className="py-2.5 pr-4 max-w-[180px]">
                        <p className="text-[#0D0F12] truncate">
                          {row.resellerName || row.resellerId}
                        </p>
                        {row.resellerEmail && (
                          <p className="text-[11px] text-[#525866] truncate">{row.resellerEmail}</p>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <p className="text-[#0D0F12]">{row.bankName}</p>
                        <p className="font-mono text-[11px] text-[#525866]">
                          {row.maskedAccountNumber} · {row.maskedAccountHolderName}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.grossAmountKobo)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.netPayoutKobo)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={financeStatusTone(row.status)}>
                          {humanizeFinanceLabel(row.status)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap tabular-nums">
                        {formatFinanceDate(row.requestedAt)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap">
                        {row.processingDate ? formatFinanceDate(row.processingDate) : 'Unavailable'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <Button variant="outline" size="sm" onClick={() => void openDetail(row)}>
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[10px] text-[#525866]">{processingDateNote}</p>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} withdrawal request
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

      <AdminWithdrawalDetailDrawer
        open={selectedId !== null}
        onClose={() => {
          setSelectedId(null);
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
