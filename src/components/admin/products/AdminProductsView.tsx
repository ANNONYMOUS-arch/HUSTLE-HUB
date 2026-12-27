import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, Modal } from '../../../design-system';
import type {
  AdminProductDetailResponse,
  AdminProductRow,
  AdminProductsListResponse,
} from '../../../lib/adminGovernance';
import { apiRequest } from '../../../lib/firebase';
import { formatKoboAsNaira } from '../../../lib/payments';
import { AdminSectionHeader } from '../shared';
import {
  AdminProductDetailDrawer,
  type ProductModerationDecision,
} from './AdminProductDetailDrawer';
import { AdminVirtualNumberOfferingsPanel } from './AdminVirtualNumberOfferingsPanel';

export interface AdminProductsViewProps {
  getIdToken: () => Promise<string | null>;
}

interface PendingProductAction {
  product: AdminProductRow;
  decision: ProductModerationDecision;
}

type ProductsTab = 'catalogue' | 'virtual_numbers';

function productStatusTone(status: AdminProductRow['status']): 'emerald' | 'red' | 'yellow' | 'neutral' {
  if (status === 'active') return 'emerald';
  if (status === 'rejected') return 'red';
  if (status === 'pending_approval') return 'yellow';
  return 'neutral';
}

export function AdminProductsView({ getIdToken }: AdminProductsViewProps) {
  const [activeTab, setActiveTab] = useState<ProductsTab>('catalogue');

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_approval' | 'active' | 'rejected' | 'draft'
  >('all');
  const [sellabilityFilter, setSellabilityFilter] = useState<'all' | 'sellable' | 'unavailable'>(
    'all',
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | 'firestore' | 'demo_catalog'>('all');

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminProductRow[]>([]);
  const [facets, setFacets] = useState<AdminProductsListResponse['facets']>({
    categories: [],
    suppliers: [],
  });
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'info' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminProductDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingProductAction | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (supplierFilter !== 'all') params.set('supplierId', supplierFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (sellabilityFilter !== 'all') params.set('sellability', sellabilityFilter);
      if (sourceFilter !== 'all') params.set('source', sourceFilter);
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminProductsListResponse>(
        `/api/v1/admin/products?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setFacets(res.facets);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load product catalogue.');
    } finally {
      setLoading(false);
    }
  }, [
    getIdToken,
    query,
    categoryFilter,
    supplierFilter,
    statusFilter,
    sellabilityFilter,
    sourceFilter,
    activeCursor,
  ]);

  useEffect(() => {
    if (activeTab === 'catalogue') {
      void loadProducts();
    }
  }, [activeTab, loadProducts]);

  const loadProductDetail = useCallback(
    async (productId: string) => {
      setSelectedId(productId);
      setDetail(null);
      setDetailError(null);
      setDetailLoading(true);
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await apiRequest<AdminProductDetailResponse>(
          `/api/v1/admin/products/${encodeURIComponent(productId)}`,
          { idToken: token },
        );
        setDetail(res);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'Unable to load product details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [getIdToken],
  );

  const openActionModal = (product: AdminProductRow, decision: ProductModerationDecision) => {
    setPendingAction({ product, decision });
    setActionNotes('');
  };

  const confirmAction = async () => {
    if (!pendingAction) return;
    const { product, decision } = pendingAction;
    setActionBusy(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/api/v1/admin/products/${encodeURIComponent(product.productId)}/review`, {
        method: 'POST',
        idToken: token,
        body: {
          decision,
          reviewNotes: actionNotes.trim() || `Admin set product to ${decision}.`,
        },
      });
      setFeedback({
        tone: 'info',
        text: `Product "${product.name}" marked as ${decision}.`,
      });
      setPendingAction(null);
      setActionNotes('');
      await loadProducts();
      if (selectedId === product.productId) {
        await loadProductDetail(product.productId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit product review decision.';
      const isPolicyOrDeferred =
        msg.toLowerCase().includes('deferred') ||
        msg.toLowerCase().includes('supplier') ||
        msg.toLowerCase().includes('policy');
      setFeedback({
        tone: isPolicyOrDeferred ? 'warning' : 'error',
        text: msg,
      });
      setPendingAction(null);
      await loadProducts();
      if (selectedId === product.productId) {
        await loadProductDetail(product.productId);
      }
    } finally {
      setActionBusy(false);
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

  const canApproveRow = (prod: AdminProductRow) =>
    prod.source === 'firestore' &&
    !prod.deferredCategory &&
    !prod.suspensionBarrierActive &&
    prod.owningSupplierStatus === 'approved' &&
    prod.status !== 'active';

  const canRejectRow = (prod: AdminProductRow) =>
    prod.source === 'firestore' && prod.status !== 'rejected';

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Product Governance"
        description="Inspect Firestore supplier listings alongside canonical demo reference products, review sellability restrictions, and inspect virtual number offerings."
        action={
          activeTab === 'catalogue' ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadProducts()}
            >
              Refresh
            </Button>
          ) : undefined
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12]">
        <span className="font-semibold">SANDBOX ENVIRONMENT</span> — Social Media Services remains
        deferred and unavailable for sale across Starter and Pro plans. Demo reference products are
        read-only and awaiting live supplier integration.
      </div>

      {/* Segmented Tab Bar */}
      <div
        className="inline-flex rounded-xl border border-[#E5E5E0] bg-white p-1 gap-1"
        role="tablist"
        aria-label="Product governance views"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'catalogue'}
          onClick={() => setActiveTab('catalogue')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'catalogue'
              ? 'bg-[#0D0F12] text-white'
              : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]'
          }`}
        >
          Catalogue
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'virtual_numbers'}
          onClick={() => setActiveTab('virtual_numbers')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'virtual_numbers'
              ? 'bg-[#0D0F12] text-white'
              : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]'
          }`}
        >
          Virtual Number Offerings
        </button>
      </div>

      {activeTab === 'virtual_numbers' ? (
        <AdminVirtualNumberOfferingsPanel getIdToken={getIdToken} />
      ) : (
        <>
          {feedback && (
            <Alert tone={feedback.tone} title="Product Review Update">
              {feedback.text}
            </Alert>
          )}

          {/* Filter Toolbar */}
          <Card padding="md">
            <form onSubmit={handleSearchSubmit} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="admin-products-search"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Search product name, ID, category, or supplier
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-products-search"
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="e.g. prod-, MTN, or Canva"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label
                    htmlFor="admin-products-category"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="admin-products-category"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      resetPagination();
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    <option value="all">All Categories</option>
                    {facets.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-products-supplier"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Supplier
                  </label>
                  <select
                    id="admin-products-supplier"
                    value={supplierFilter}
                    onChange={(e) => {
                      setSupplierFilter(e.target.value);
                      resetPagination();
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    <option value="all">All Suppliers</option>
                    {facets.suppliers.map((sup) => (
                      <option key={sup.supplierId} value={sup.supplierId}>
                        {sup.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-products-status"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Review Status
                  </label>
                  <select
                    id="admin-products-status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(
                        e.target.value as
                          | 'all'
                          | 'pending_approval'
                          | 'active'
                          | 'rejected'
                          | 'draft',
                      );
                      resetPagination();
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending_approval">Pending Approval</option>
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-products-sellability"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Sellability
                  </label>
                  <select
                    id="admin-products-sellability"
                    value={sellabilityFilter}
                    onChange={(e) => {
                      setSellabilityFilter(e.target.value as 'all' | 'sellable' | 'unavailable');
                      resetPagination();
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    <option value="all">All</option>
                    <option value="sellable">Sellable</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-products-source"
                    className="block text-[11px] font-medium text-[#525866] mb-1"
                  >
                    Source
                  </label>
                  <select
                    id="admin-products-source"
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value as 'all' | 'firestore' | 'demo_catalog');
                      resetPagination();
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  >
                    <option value="all">All Sources</option>
                    <option value="firestore">Firestore Listings</option>
                    <option value="demo_catalog">Demo Reference Data</option>
                  </select>
                </div>
              </div>
            </form>
          </Card>

          {error && (
            <Alert tone="error" title="Failed to load product catalogue">
              {error}
            </Alert>
          )}

          {truncated && (
            <Alert tone="warning" title="Results may be incomplete">
              Scan cap ({scanCap} docs/collection) reached for:{' '}
              <span className="font-mono">{truncatedSources.join(', ')}</span>. Displayed counts and
              facets reflect only scanned records.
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
                  <p className="text-sm font-semibold text-[#0D0F12]">No matching products found</p>
                  <p className="mt-1 text-xs text-[#525866]">
                    No Firestore listings or demo reference products matched your active filters.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-[#525866]">
                        <th className="py-2.5 pr-4 font-semibold">Product</th>
                        <th className="py-2.5 pr-4 font-semibold">Category</th>
                        <th className="py-2.5 pr-4 font-semibold">Supplier</th>
                        <th className="py-2.5 pr-4 font-semibold">Cost / Suggested</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        <th className="py-2.5 pr-4 font-semibold">Availability</th>
                        <th className="py-2.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0]/70">
                      {items.map((prod) => {
                        const primaryBlock = prod.unavailableReasons.find(
                          (r) => r.code !== 'demo_reference_only',
                        );
                        return (
                          <tr key={prod.productId} className="hover:bg-[#F8F8F6]/70">
                            <td className="py-2.5 pr-4 min-w-[200px]">
                              <p className="font-semibold text-[#0D0F12]">{prod.name}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                                <span className="font-mono text-[#525866]">{prod.productId}</span>
                                {prod.source === 'demo_catalog' || prod.isDemoData ? (
                                  <span className="text-[#92400E] font-medium">Demo data</span>
                                ) : (
                                  <span className="text-[#525866]">Firestore</span>
                                )}
                                {prod.deferredCategory && (
                                  <span className="text-[#991B1B] font-semibold">Deferred</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 pr-4 text-[#525866] whitespace-nowrap">
                              {prod.category}
                            </td>
                            <td className="py-2.5 pr-4 text-[#0D0F12] max-w-[160px] truncate">
                              {prod.supplierDisplayName}
                              {prod.suspensionBarrierActive && (
                                <span className="block text-[10px] font-mono text-[#991B1B]">
                                  barrier active
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap tabular-nums">
                              {formatKoboAsNaira(prod.supplierCostKobo)} /{' '}
                              {formatKoboAsNaira(prod.suggestedSellingPriceKobo)}
                            </td>
                            <td className="py-2.5 pr-4 whitespace-nowrap">
                              <Badge tone={productStatusTone(prod.status)}>
                                {prod.status.replace(/_/g, ' ')}
                              </Badge>
                            </td>
                            <td className="py-2.5 pr-4 min-w-[150px]">
                              {prod.sellable ? (
                                <span className="text-[#065F46] font-semibold">Sellable</span>
                              ) : (
                                <div>
                                  <span className="inline-flex items-center gap-1 text-[#991B1B] font-semibold">
                                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                                    Unavailable
                                  </span>
                                  {primaryBlock && (
                                    <p className="text-[10px] text-[#525866] leading-tight mt-0.5">
                                      {primaryBlock.label}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => void loadProductDetail(prod.productId)}
                              >
                                Details
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={actionBusy || !canApproveRow(prod)}
                                leftIcon={<Check className="w-3.5 h-3.5" />}
                                onClick={() => openActionModal(prod, 'active')}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={actionBusy || !canRejectRow(prod)}
                                leftIcon={<XCircle className="w-3.5 h-3.5" />}
                                onClick={() => openActionModal(prod, 'rejected')}
                              >
                                Reject
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
                <span className="text-[#525866] tabular-nums">
                  {totalMatched.toLocaleString('en-NG')} matching product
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

          <AdminProductDetailDrawer
            open={selectedId !== null}
            onClose={() => {
              setSelectedId(null);
              setDetail(null);
              setDetailError(null);
            }}
            detail={detail}
            loading={detailLoading}
            error={detailError}
            actionBusy={actionBusy}
            onRequestAction={openActionModal}
          />

          <Modal
            isOpen={pendingAction !== null}
            onClose={() => {
              if (!actionBusy) {
                setPendingAction(null);
                setActionNotes('');
              }
            }}
            title={
              pendingAction
                ? pendingAction.decision === 'active'
                  ? `Approve "${pendingAction.product.name}"?`
                  : `Reject "${pendingAction.product.name}"?`
                : ''
            }
            description={
              pendingAction?.decision === 'active'
                ? 'Validates compliance policy, owning supplier approval, and deferred-category blocks server-side before activating this Firestore listing.'
                : 'Marks this Firestore listing as rejected and records the decision in supplierActivity and auditLogs. Historical orders remain preserved.'
            }
          >
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="product-review-notes"
                  className="block text-xs font-medium text-[#0D0F12] mb-1"
                >
                  Review notes / reason (optional, max 500 chars)
                </label>
                <textarea
                  id="product-review-notes"
                  rows={3}
                  maxLength={500}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder={
                    pendingAction?.decision === 'rejected'
                      ? 'e.g. Incomplete compliance documentation or pricing mismatch'
                      : 'Add internal review context for the audit log...'
                  }
                  className="w-full rounded-lg border border-[#E5E5E0] bg-white px-3 py-2 text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E0]">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => {
                    setPendingAction(null);
                    setActionNotes('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => void confirmAction()}
                >
                  {actionBusy
                    ? 'Submitting...'
                    : pendingAction?.decision === 'active'
                      ? 'Confirm Approve'
                      : 'Confirm Reject'}
                </Button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  );
}
