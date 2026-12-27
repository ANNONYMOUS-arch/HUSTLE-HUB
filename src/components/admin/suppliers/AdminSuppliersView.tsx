import { useCallback, useEffect, useState } from 'react';
import { Ban, Check, ChevronLeft, ChevronRight, RefreshCw, Search, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, Modal } from '../../../design-system';
import type {
  AdminSupplierDetailResponse,
  AdminSupplierRow,
  AdminSuppliersListResponse,
} from '../../../lib/adminGovernance';
import { apiRequest } from '../../../lib/firebase';
import { AdminSectionHeader } from '../shared';
import {
  AdminSupplierDetailDrawer,
  type SupplierModerationDecision,
} from './AdminSupplierDetailDrawer';

export interface AdminSuppliersViewProps {
  getIdToken: () => Promise<string | null>;
}

interface PendingSupplierAction {
  supplier: AdminSupplierRow;
  decision: SupplierModerationDecision;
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

function supplierTone(status: AdminSupplierRow['approvalStatus']): 'emerald' | 'red' | 'yellow' {
  if (status === 'approved') return 'emerald';
  if (status === 'rejected' || status === 'suspended') return 'red';
  return 'yellow';
}

export function AdminSuppliersView({ getIdToken }: AdminSuppliersViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_review' | 'approved' | 'rejected' | 'suspended'
  >('all');
  const [barrierOnly, setBarrierOnly] = useState(false);

  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const [pageIndex, setPageIndex] = useState(0);

  const [items, setItems] = useState<AdminSupplierRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [truncatedSources, setTruncatedSources] = useState<string[]>([]);
  const [scanCap, setScanCap] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'warning' | 'error'; text: string } | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminSupplierDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingSupplierAction | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const activeCursor = cursorStack[pageIndex];

  const resetPagination = () => {
    setCursorStack([undefined]);
    setPageIndex(0);
  };

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (barrierOnly) params.set('barrierOnly', 'true');
      if (activeCursor) params.set('cursor', activeCursor);
      params.set('limit', '20');

      const res = await apiRequest<AdminSuppliersListResponse>(
        `/api/v1/admin/suppliers?${params.toString()}`,
        { idToken: token },
      );
      setItems(res.items);
      setTotalMatched(res.totalMatched);
      setNextCursor(res.nextCursor);
      setTruncated(res.truncated);
      setTruncatedSources(res.truncatedSources);
      setScanCap(res.scanCapPerCollection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load supplier directory.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, query, statusFilter, barrierOnly, activeCursor]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const loadSupplierDetail = useCallback(
    async (supplierId: string) => {
      setSelectedId(supplierId);
      setDetail(null);
      setDetailError(null);
      setDetailLoading(true);
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await apiRequest<AdminSupplierDetailResponse>(
          `/api/v1/admin/suppliers/${encodeURIComponent(supplierId)}`,
          { idToken: token },
        );
        setDetail(res);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'Unable to load supplier details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [getIdToken],
  );

  const openActionModal = (supplier: AdminSupplierRow, decision: SupplierModerationDecision) => {
    setPendingAction({ supplier, decision });
    setActionNotes('');
  };

  const confirmAction = async () => {
    if (!pendingAction) return;
    const { supplier, decision } = pendingAction;
    setActionBusy(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<{
        deactivatedProductCount?: number;
        cumulativeDeactivatedCount?: number;
        suspensionComplete?: boolean;
        barrierActive?: boolean;
        resumed?: boolean;
      }>(`/api/v1/admin/suppliers/${encodeURIComponent(supplier.supplierId)}/review`, {
        method: 'POST',
        idToken: token,
        body: {
          decision,
          reviewNotes: actionNotes.trim() || `Admin set supplier to ${decision}.`,
        },
      });

      if (decision === 'suspended') {
        const count = res.cumulativeDeactivatedCount ?? res.deactivatedProductCount ?? 0;
        setFeedback({
          tone: 'info',
          text: `Supplier ${supplier.businessName} suspended. ${count} active listing(s) paused${res.resumed ? ' (resumed cascade)' : ''}. Historical orders remain unchanged.`,
        });
      } else if (decision === 'approved' && supplier.approvalStatus === 'suspended') {
        setFeedback({
          tone: 'info',
          text: `Supplier ${supplier.businessName} re-approved and operational barrier cleared. Previously paused draft products stay inactive until individually re-reviewed.`,
        });
      } else {
        setFeedback({
          tone: 'info',
          text: `Supplier ${supplier.businessName} marked as ${decision.replace(/_/g, ' ')}.`,
        });
      }

      setPendingAction(null);
      setActionNotes('');
      await loadSuppliers();
      if (selectedId === supplier.supplierId) {
        await loadSupplierDetail(supplier.supplierId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit supplier review decision.';
      const isIncomplete =
        msg.toLowerCase().includes('incomplete') || msg.toLowerCase().includes('resume');
      setFeedback({
        tone: isIncomplete ? 'warning' : 'error',
        text: isIncomplete
          ? `${msg} The suspension barrier remains active; retry Suspend to finish deactivating remaining listings.`
          : msg,
      });
      setPendingAction(null);
      await loadSuppliers();
      if (selectedId === supplier.supplierId) {
        await loadSupplierDetail(supplier.supplierId);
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

  const actionTitle = pendingAction
    ? pendingAction.decision === 'suspended'
      ? `Suspend ${pendingAction.supplier.businessName}?`
      : pendingAction.decision === 'rejected'
        ? `Reject ${pendingAction.supplier.businessName}?`
        : pendingAction.supplier.approvalStatus === 'suspended'
          ? `Re-approve ${pendingAction.supplier.businessName}?`
          : `Approve ${pendingAction.supplier.businessName}?`
    : '';

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Supplier Governance"
        description="Search suppliers, inspect compliance records and activity history, and run existing approve, reject, suspend, and re-approve workflows."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadSuppliers()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12]">
        <span className="font-semibold">SANDBOX ENVIRONMENT</span> — No external supplier APIs are
        connected. Suspending a supplier activates the non-PII{' '}
        <span className="font-mono">suspendedSuppliers</span> barrier and cascades active listings
        to <span className="font-mono">draft</span> without modifying historical orders.
      </div>

      {feedback && (
        <Alert tone={feedback.tone} title="Supplier Review Update">
          {feedback.text}
        </Alert>
      )}

      {/* Filter Toolbar */}
      <Card padding="md">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor="admin-suppliers-search"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Search business name, ID, email, or category
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#525866] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="admin-suppliers-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. Telco Direct or sup-"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-suppliers-status"
              className="block text-[11px] font-medium text-[#525866] mb-1"
            >
              Approval / Suspension Status
            </label>
            <select
              id="admin-suppliers-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as
                    | 'all'
                    | 'pending_review'
                    | 'approved'
                    | 'rejected'
                    | 'suspended',
                );
                resetPagination();
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <label className="h-9 flex items-center gap-2 px-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#0D0F12] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={barrierOnly}
              onChange={(e) => {
                setBarrierOnly(e.target.checked);
                resetPagination();
              }}
              className="accent-[#0D0F12]"
            />
            <span className="truncate">Barrier active only</span>
          </label>

          <button
            type="submit"
            className="h-9 px-3 rounded-lg bg-[#0D0F12] text-white text-xs font-semibold hover:bg-[#0D0F12]/90 transition-colors cursor-pointer"
          >
            Search
          </button>
        </form>
      </Card>

      {error && (
        <Alert tone="error" title="Failed to load suppliers">
          {error}
        </Alert>
      )}

      {truncated && (
        <Alert tone="warning" title="Results may be incomplete">
          Scan cap ({scanCap} docs/collection) reached for:{' '}
          <span className="font-mono">{truncatedSources.join(', ')}</span>. Displayed counts and
          matches reflect only scanned records.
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
              <p className="text-sm font-semibold text-[#0D0F12]">No matching suppliers found</p>
              <p className="mt-1 text-xs text-[#525866]">
                No supplier records matched your current search or status filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Supplier</th>
                    <th className="py-2.5 pr-4 font-semibold">Categories</th>
                    <th className="py-2.5 pr-4 font-semibold">Products</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">Updated</th>
                    <th className="py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((sup) => (
                    <tr key={sup.supplierId} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 min-w-[200px]">
                        <p className="font-semibold text-[#0D0F12]">{sup.businessName}</p>
                        <p className="text-[11px] text-[#525866] truncate">
                          {sup.contactEmail || sup.supplierId}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4 text-[#525866] max-w-[200px] truncate">
                        {sup.categoriesSupported.length > 0
                          ? sup.categoriesSupported.join(', ')
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap tabular-nums">
                        {sup.submittedProductCount} total · {sup.activeProductCount} active
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Badge tone={supplierTone(sup.approvalStatus)}>
                            {sup.approvalStatus.replace(/_/g, ' ')}
                          </Badge>
                          {sup.suspensionBarrierActive && (
                            <span className="text-[10px] font-mono text-[#991B1B]">barrier</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] whitespace-nowrap tabular-nums">
                        {formatDateOnly(sup.updatedAt || sup.createdAt)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void loadSupplierDetail(sup.supplierId)}
                        >
                          Details
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={actionBusy || sup.approvalStatus === 'approved'}
                          leftIcon={<Check className="w-3.5 h-3.5" />}
                          onClick={() => openActionModal(sup, 'approved')}
                        >
                          {sup.approvalStatus === 'suspended' ? 'Re-approve' : 'Approve'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusy || sup.approvalStatus === 'suspended'}
                          leftIcon={<Ban className="w-3.5 h-3.5" />}
                          onClick={() => openActionModal(sup, 'suspended')}
                        >
                          Suspend
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusy || sup.approvalStatus === 'rejected'}
                          leftIcon={<XCircle className="w-3.5 h-3.5" />}
                          onClick={() => openActionModal(sup, 'rejected')}
                        >
                          Reject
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
              {totalMatched.toLocaleString('en-NG')} matching supplier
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

      <AdminSupplierDetailDrawer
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
        title={actionTitle}
        description={
          pendingAction?.decision === 'suspended'
            ? 'Activates the suspendedSuppliers barrier immediately and pauses all active listings to draft (resumable on retry if interrupted). Historical orders are preserved.'
            : pendingAction?.decision === 'approved' &&
                pendingAction.supplier.approvalStatus === 'suspended'
              ? 'Clears the suspension barrier and marks this supplier approved. Previously paused draft products remain inactive until individually re-reviewed.'
              : 'Records your decision and updates supplierActivity and auditLogs.'
        }
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="supplier-review-notes"
              className="block text-xs font-medium text-[#0D0F12] mb-1"
            >
              Review notes / reason (optional, max 500 chars)
            </label>
            <textarea
              id="supplier-review-notes"
              rows={3}
              maxLength={500}
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder={
                pendingAction?.decision === 'suspended'
                  ? 'e.g. Compliance audit triggered or fulfilment failures reported'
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
                : pendingAction?.decision === 'suspended'
                  ? 'Confirm Suspend'
                  : pendingAction?.decision === 'rejected'
                    ? 'Confirm Reject'
                    : pendingAction?.supplier.approvalStatus === 'suspended'
                      ? 'Confirm Re-approve'
                      : 'Confirm Approve'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
