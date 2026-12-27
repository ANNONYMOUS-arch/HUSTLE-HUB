import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Globe, Lock, RefreshCw, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminVirtualNumberOfferingRow,
  AdminVirtualNumberOfferingsResponse,
} from '../../../lib/adminGovernance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';

export interface AdminVirtualNumberOfferingsPanelProps {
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

function offeringStatusTone(status: string): 'emerald' | 'red' | 'yellow' | 'neutral' {
  if (status === 'active') return 'emerald';
  if (status === 'rejected') return 'red';
  if (status === 'pending_approval') return 'yellow';
  return 'neutral';
}

export function AdminVirtualNumberOfferingsPanel({
  getIdToken,
}: AdminVirtualNumberOfferingsPanelProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_approval' | 'active' | 'rejected'
  >('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminVirtualNumberOfferingRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [referenceSummary, setReferenceSummary] =
    useState<AdminVirtualNumberOfferingsResponse['referenceSummary'] | null>(null);
  const [moderationSupport, setModerationSupport] =
    useState<AdminVirtualNumberOfferingsResponse['moderationSupport'] | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadOfferings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (availabilityFilter !== 'all') params.set('availabilityStatus', availabilityFilter);
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminVirtualNumberOfferingsResponse>(
        `/api/v1/admin/virtual-number-offerings?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
      setReferenceSummary(res.referenceSummary);
      setModerationSupport(res.moderationSupport);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load virtual number offerings.',
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, statusFilter, availabilityFilter, activeCursor]);

  useEffect(() => {
    void loadOfferings();
  }, [loadOfferings]);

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
    <div className="space-y-4">
      <Alert tone="info" title="Read-only review view">
        <span className="inline-flex items-center gap-1 font-medium mr-1">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Moderation write workflow unavailable:
        </span>
        {moderationSupport?.gapNote ||
          'No backend moderation endpoint or reviewNotes/reviewedByAdminUid schema fields exist for virtualNumberOfferings yet. Actual Firestore records are displayed read-only.'}
      </Alert>

      {/* Static Reference Directory Separation Summary */}
      {referenceSummary && (
        <Card padding="md">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start gap-2.5 max-w-xl">
              <Globe className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-semibold text-[#0D0F12]">
                  Static Reference Directory vs. Live Offerings
                </h3>
                <p className="mt-0.5 text-[11px] text-[#525866] leading-relaxed">
                  {referenceSummary.note}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 shrink-0 text-center">
              <div className="rounded-lg border border-[#E5E5E0] bg-[#F8F8F6] px-3 py-2">
                <p className="text-base font-bold font-mono text-[#0D0F12] tabular-nums">
                  {referenceSummary.totalReferenceCountries}
                </p>
                <p className="text-[10px] text-[#525866]">Reference Countries</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E0] bg-[#F8F8F6] px-3 py-2">
                <p className="text-base font-bold font-mono text-[#0D0F12] tabular-nums">
                  {referenceSummary.demoSeedCorridorCount}
                </p>
                <p className="text-[10px] text-[#525866]">Demo Seed Corridors</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E0] bg-[#F8F8F6] px-3 py-2">
                <p className="text-base font-bold font-mono text-[#0D0F12] tabular-nums">
                  {referenceSummary.pendingIntegrationCountryCount}
                </p>
                <p className="text-[10px] text-[#525866]">Awaiting Integration</p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card padding="md">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor="admin-offerings-search"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Search offering ID, ISO, country, service, or supplier
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="admin-offerings-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. NG, US, whatsapp, or offering ID"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-offerings-status"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Offering Status
            </label>
            <select
              id="admin-offerings-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as 'all' | 'pending_approval' | 'active' | 'rejected',
                );
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="active">Active</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-offerings-availability"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Availability
            </label>
            <select
              id="admin-offerings-availability"
              value={availabilityFilter}
              onChange={(e) => {
                setAvailabilityFilter(e.target.value);
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Availability</option>
              <option value="available_sandbox">Available (Sandbox)</option>
              <option value="low_stock_sandbox">Low Stock (Sandbox)</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="supplier_integration_pending">Integration Pending</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 h-9 px-3 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer"
            >
              Search
            </button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Refresh virtual number offerings"
              onClick={() => void loadOfferings()}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Failed to load virtual number offerings">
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
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 rounded bg-[#E5E5E0]/50 animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#0D0F12]">
                No Firestore virtual number offerings found
              </p>
              <p className="mt-1 text-xs text-[#525866] max-w-md mx-auto">
                No records in <span className="font-mono">virtualNumberOfferings</span> matched
                your filters. Reference countries in the static directory are intentionally not
                fabricated as live offerings.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Country / Offering</th>
                    <th className="py-2.5 pr-4 font-semibold">Supplier</th>
                    <th className="py-2.5 pr-4 font-semibold">Service / Type</th>
                    <th className="py-2.5 pr-4 font-semibold">Cost / Suggested</th>
                    <th className="py-2.5 pr-4 font-semibold">Availability</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((item) => (
                    <tr key={item.offeringId} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 min-w-[180px]">
                        <p className="font-semibold text-[#0D0F12]">
                          {item.countryName || item.isoCode || '—'}{' '}
                          <span className="font-mono text-[11px] font-normal text-[#525866]">
                            ({item.isoCode || '—'})
                          </span>
                        </p>
                        <p className="font-mono text-[10px] text-[#525866] flex items-center gap-1.5">
                          <span>{item.offeringId}</span>
                          {item.isDemoData && (
                            <span className="text-[#92400E] font-medium">demo</span>
                          )}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4 text-[#0D0F12] max-w-[160px] truncate">
                        {item.supplierDisplayName}
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                        <span className="text-[#0D0F12] font-medium">{item.serviceCode || '—'}</span>
                        <span className="block text-[10px] capitalize">
                          {item.numberType.replace(/_/g, ' ') || '—'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap tabular-nums">
                        {item.supplierCostKobo > 0 || item.suggestedSellingPriceKobo > 0 ? (
                          <>
                            {formatKoboAsNaira(item.supplierCostKobo)} /{' '}
                            {formatKoboAsNaira(item.suggestedSellingPriceKobo)}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap capitalize">
                        {item.availabilityStatus.replace(/_/g, ' ')}
                        {item.estimatedFulfilmentTime && (
                          <span className="block text-[10px] text-[#525866]">
                            ETA: {item.estimatedFulfilmentTime}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={offeringStatusTone(item.status)}>
                          {item.status.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="py-2.5 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatDateOnly(item.updatedAt || item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} Firestore offering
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
    </div>
  );
}
