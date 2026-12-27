import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Alert, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminUserDetailResponse,
  AdminUserDirectoryRow,
  AdminUsersListResponse,
} from '../../../lib/adminAnalytics';
import { apiRequest } from '../../../lib/firebase';
import { AdminSectionHeader } from '../shared';
import { AdminUserDetailDrawer } from './AdminUserDetailDrawer';

export interface AdminUsersViewProps {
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

export function AdminUsersView({ getIdToken }: AdminUsersViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'starter' | 'pro' | 'none'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'reseller' | 'admin' | 'supplier'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminUserDirectoryRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (planFilter !== 'all') params.set('plan', planFilter);
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (dateFrom) params.set('registeredFrom', dateFrom);
      if (dateTo) params.set('registeredTo', dateTo);
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminUsersListResponse>(
        `/api/v1/admin/users?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user directory.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, planFilter, roleFilter, dateFrom, dateTo, activeCursor]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(searchInput.trim());
    resetPagination();
  };

  const openUserDetail = async (uid: string) => {
    setSelectedUid(uid);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminUserDetailResponse>(
        `/api/v1/admin/users/${encodeURIComponent(uid)}`,
        { idToken: token },
      );
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load user details.');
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
        title="User Management"
        description="Read-only directory of registered HUSTLE HUB accounts, subscription tiers, store setup, and policy acceptances."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadUsers()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12]">
        <span className="font-semibold">Read-only mode · Sandbox</span> — User suspension, deletion,
        role changes, and balance or subscription edits are intentionally disabled in Phase 4.3.
      </div>

      {/* Filter Toolbar */}
      <Card padding="md">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label htmlFor="admin-users-search" className="block text-[11px] font-medium text-[#525866] mb-1">
              Search name, email, or UID
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="admin-users-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. Amina or @gmail.com"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-users-plan" className="block text-[11px] font-medium text-[#525866] mb-1">
              Subscription Plan
            </label>
            <select
              id="admin-users-plan"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value as 'all' | 'starter' | 'pro' | 'none');
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Plans</option>
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="none">No Plan</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-users-role" className="block text-[11px] font-medium text-[#525866] mb-1">
              Account Type
            </label>
            <select
              id="admin-users-role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'all' | 'reseller' | 'admin' | 'supplier');
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Roles</option>
              <option value="reseller">Reseller</option>
              <option value="supplier">Supplier</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-users-from" className="block text-[11px] font-medium text-[#525866] mb-1">
              From Date
            </label>
            <input
              id="admin-users-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>

          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <label htmlFor="admin-users-to" className="block text-[11px] font-medium text-[#525866] mb-1">
                To Date
              </label>
              <input
                id="admin-users-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  resetPagination();
                }}
                className="w-full h-9 px-2 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer shrink-0 self-end"
            >
              Search
            </button>
          </div>
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Failed to load users">
          {error}
        </Alert>
      )}

      {truncated && (
        <Alert tone="warning" title="Bounded scan active">
          Directory results are filtered from the bounded Firestore admin scan window.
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
              <p className="text-sm font-semibold text-[#0D0F12]">No matching users found</p>
              <p className="mt-1 text-xs text-[#525866]">
                Try broadening your search query, plan, role, or registration date filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">User</th>
                    <th className="py-2.5 pr-4 font-semibold">Role</th>
                    <th className="py-2.5 pr-4 font-semibold">Subscription</th>
                    <th className="py-2.5 pr-4 font-semibold">Store</th>
                    <th className="py-2.5 pr-4 font-semibold">Verified</th>
                    <th className="py-2.5 pr-4 font-semibold">Registered</th>
                    <th className="py-2.5 font-semibold text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={row.uid} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 min-w-[200px]">
                        <p className="font-semibold text-[#0D0F12]">
                          {row.fullName || 'Unnamed account'}
                        </p>
                        <p className="text-[11px] text-[#525866] truncate">{row.email || row.uid}</p>
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-[#0D0F12] whitespace-nowrap">
                        {row.role}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-[#0D0F12]">
                        {row.subscriptionPlan ? (
                          <span className="capitalize">
                            {row.subscriptionPlan} · {row.subscriptionStatus}
                          </span>
                        ) : (
                          <span className="text-[#525866]">No plan</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                        {row.hasStore ? row.storeName || 'Draft created' : '—'}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-[#0D0F12]">
                        {row.emailVerified ? 'Verified' : 'Unverified'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] whitespace-nowrap tabular-nums">
                        {formatDateOnly(row.createdAt)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openUserDetail(row.uid)}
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

          {/* Cursor Pagination */}
          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} matching account{totalMatched === 1 ? '' : 's'} ·
              Page {pageIndex + 1}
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

      <AdminUserDetailDrawer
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
