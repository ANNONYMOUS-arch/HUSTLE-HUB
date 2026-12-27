import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, RefreshCw, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminWalletDetailResponse,
  AdminWalletRow,
  AdminWalletsListResponse,
} from '../../../lib/adminFinance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import { AdminWalletDetailDrawer } from './AdminWalletDetailDrawer';
import {
  financeStatusTone,
  formatFinanceDate,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminWalletsViewProps {
  getIdToken: () => Promise<string | null>;
}

export function AdminWalletsView({ getIdToken }: AdminWalletsViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [walletStatus, setWalletStatus] = useState('all');
  const [discrepancyOnly, setDiscrepancyOnly] = useState(false);

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminWalletRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [dataModelNote, setDataModelNote] = useState(
    'Reseller wallet balances are derived directly from immutable double-entry ledgerTransactions; no separate wallets collection exists.',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedResellerId, setSelectedResellerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminWalletDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadWallets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (walletStatus !== 'all') params.set('walletStatus', walletStatus);
      if (discrepancyOnly) params.set('discrepancyOnly', 'true');
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminWalletsListResponse>(
        `/api/v1/admin/finance/wallets?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
      if (res.dataModelNote) setDataModelNote(res.dataModelNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load wallets directory.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, walletStatus, discrepancyOnly, activeCursor]);

  useEffect(() => {
    void loadWallets();
  }, [loadWallets]);

  const openDetail = async (row: AdminWalletRow) => {
    setSelectedResellerId(row.resellerId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminWalletDetailResponse>(
        `/api/v1/admin/finance/wallets/${encodeURIComponent(row.resellerId)}`,
        { idToken: token },
      );
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load wallet details.');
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
        title="Wallets"
        description="Read-only reseller wallet balances derived from the immutable double-entry ledger, with informational reconciliation diagnostics."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadWallets()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12] flex flex-wrap items-center gap-2">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong>SANDBOX · READ-ONLY</strong> — {dataModelNote} Manual balance adjustments,
          resets, and automated corrections are disabled.
        </span>
      </div>

      {/* Filters */}
      <Card padding="md">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="admin-wallets-search"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Search reseller ID, owner name, email, or store name
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-wallets-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. res_123, store name, email"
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

          <div className="flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-56">
              <label
                htmlFor="admin-wallets-status"
                className="block text-[11px] font-medium text-[#525866] mb-1"
              >
                Wallet Status
              </label>
              <select
                id="admin-wallets-status"
                value={walletStatus}
                onChange={(e) => {
                  setWalletStatus(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                <option value="all">All Statuses</option>
                <option value="derived_active">Derived Active</option>
                <option value="negative_deficit">Negative Deficit</option>
                <option value="no_ledger_activity">No Ledger Activity</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 h-9 text-xs text-[#0D0F12] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={discrepancyOnly}
                onChange={(e) => {
                  setDiscrepancyOnly(e.target.checked);
                  resetPagination();
                }}
                className="rounded border-[#E5E5E0] text-[#0D0F12] focus:ring-[#0D0F12]"
              />
              <span>Discrepancies only</span>
            </label>
          </div>
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Failed to load wallets">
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
              <p className="text-sm font-semibold text-[#0D0F12]">No matching wallets found</p>
              <p className="mt-1 text-xs text-[#525866]">
                No reseller wallet records matched your current filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Reseller / Store</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Available</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Pending</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Reserved</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Withdrawals</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">Reconciliation</th>
                    <th className="py-2.5 pr-4 font-semibold">Last Activity</th>
                    <th className="py-2.5 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={row.resellerId} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 max-w-[200px]">
                        <p className="text-[#0D0F12] font-medium truncate">
                          {row.storeName || row.ownerName || row.resellerId}
                        </p>
                        <p className="text-[11px] text-[#525866] truncate">
                          {row.ownerEmail || row.resellerId}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.availableBalanceKobo)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.pendingEarningsKobo)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.reservedForWithdrawalKobo)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.totalWithdrawalsKobo)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={financeStatusTone(row.walletStatus)}>
                          {humanizeFinanceLabel(row.walletStatus)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        {row.reconciliationErrorCount > 0 ? (
                          <Badge tone="red">
                            {row.reconciliationErrorCount} err
                            {row.reconciliationWarningCount > 0
                              ? ` · ${row.reconciliationWarningCount} warn`
                              : ''}
                          </Badge>
                        ) : row.reconciliationWarningCount > 0 ? (
                          <Badge tone="yellow">{row.reconciliationWarningCount} warn</Badge>
                        ) : (
                          <Badge tone="emerald">OK</Badge>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap tabular-nums">
                        {formatFinanceDate(row.lastActivityAt)}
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
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} reseller wallet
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

      <AdminWalletDetailDrawer
        open={selectedResellerId !== null}
        onClose={() => {
          setSelectedResellerId(null);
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
