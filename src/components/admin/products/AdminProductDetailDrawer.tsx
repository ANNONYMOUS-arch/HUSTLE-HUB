import { useEffect } from 'react';
import { Ban, Check, Info, ShieldAlert, X, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminProductDetailResponse,
  AdminProductRow,
} from '../../../lib/adminGovernance';
import { formatKoboAsNaira } from '../../../lib/payments';

export type ProductModerationDecision = 'active' | 'rejected';

export interface AdminProductDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminProductDetailResponse | null;
  loading: boolean;
  error: string | null;
  actionBusy: boolean;
  onRequestAction: (product: AdminProductRow, decision: ProductModerationDecision) => void;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function productStatusTone(status: AdminProductRow['status']): 'emerald' | 'red' | 'yellow' | 'neutral' {
  if (status === 'active') return 'emerald';
  if (status === 'rejected') return 'red';
  if (status === 'pending_approval') return 'yellow';
  return 'neutral';
}

export function AdminProductDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
  actionBusy,
  onRequestAction,
}: AdminProductDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const prod = detail?.product ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Product details"
    >
      <div
        className="fixed inset-0 bg-[#0D0F12]/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-2xl h-full bg-[#F8F8F6] border-l border-[#E5E5E0] flex flex-col shadow-xl">
        <div className="h-16 px-5 bg-white border-b border-[#E5E5E0] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-bold text-[#0D0F12] truncate">
              {prod?.name || 'Product Details'}
            </h2>
            <p className="text-[11px] font-mono text-[#525866] truncate">
              {prod
                ? `${prod.productId} · ${prod.source === 'demo_catalog' ? 'Demo Reference' : 'Firestore Listing'}`
                : 'Loading product record'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-24 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-32 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
            </div>
          )}

          {error && (
            <Alert tone="error" title="Unable to load product details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && prod && (
            <>
              {prod.deferredCategory && (
                <Alert tone="error" title="Deferred category — unavailable for sale">
                  This product belongs to a deferred category ({prod.category}). Customer checkout
                  and admin activation are blocked server-side across Starter and Pro plans.
                  Historical records are preserved.
                </Alert>
              )}

              {(prod.source === 'demo_catalog' || prod.isDemoData) && (
                <Alert tone="info" title="Demo reference data — awaiting live integration">
                  This record is seeded reference data for catalogue preview and governance
                  visibility. Live supplier API integration is not yet connected.
                  {prod.source === 'demo_catalog' &&
                    ' Canonical demo records are read-only and cannot be moderated as Firestore listings.'}
                </Alert>
              )}

              {detail.owningSupplier &&
                (detail.owningSupplier.suspensionBarrierActive ||
                  detail.owningSupplier.approvalStatus !== 'approved') && (
                  <Alert tone="warning" title="Owning supplier blocks availability">
                    Supplier <span className="font-semibold">{detail.owningSupplier.businessName}</span>{' '}
                    is currently{' '}
                    <span className="font-mono">
                      {detail.owningSupplier.approvalStatus.replace(/_/g, ' ')}
                    </span>
                    {detail.owningSupplier.suspensionBarrierActive
                      ? ' with an active suspension barrier.'
                      : '.'}
                  </Alert>
                )}

              {/* Moderation Bar */}
              <Card padding="md">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#525866]">Review Status:</span>
                    <Badge tone={productStatusTone(prod.status)}>
                      {prod.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge tone={prod.sellable ? 'emerald' : 'red'}>
                      {prod.sellable ? 'Sellable' : 'Unavailable'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={actionBusy || !detail.canApprove}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                      onClick={() => onRequestAction(prod, 'active')}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actionBusy || !detail.canReject}
                      leftIcon={<XCircle className="w-3.5 h-3.5" />}
                      onClick={() => onRequestAction(prod, 'rejected')}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
                {detail.approvalBlockReason && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#525866]">
                    <Ban className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#991B1B]" aria-hidden="true" />
                    <span>{detail.approvalBlockReason}</span>
                  </p>
                )}
              </Card>

              {/* Sellability Breakdown */}
              {prod.unavailableReasons.length > 0 && (
                <Card padding="md">
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-2 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#991B1B]" aria-hidden="true" />
                    Availability &amp; Policy Notes
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#0D0F12]">
                    {prod.unavailableReasons.map((reason) => (
                      <li key={reason.code} className="flex items-start gap-2">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F8F8F6] border border-[#E5E5E0] text-[#525866] shrink-0">
                          {reason.code}
                        </span>
                        <span>{reason.label}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {/* Product Details */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">Product Record</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Description</dt>
                    <dd className="mt-0.5 text-[#0D0F12] leading-relaxed">
                      {prod.description || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Category</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">{prod.category}</dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Data Source</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {prod.source === 'demo_catalog'
                        ? 'Demo Reference Data (awaiting integration)'
                        : 'Firestore Listing'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Supplier Cost</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(prod.supplierCostKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Suggested Selling Price</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(prod.suggestedSellingPriceKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Platform Fee Rate</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {(prod.platformFeeRateBps / 100).toFixed(2)}% ({prod.platformFeeRateBps} bps)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Subscription Eligibility</dt>
                    <dd className="mt-0.5 capitalize text-[#0D0F12]">
                      {prod.subscriptionEligibility.replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Fulfilment Method</dt>
                    <dd className="mt-0.5 capitalize text-[#0D0F12]">
                      {prod.fulfilmentMethod.replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Estimated Fulfilment Time</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {prod.estimatedFulfilmentTime || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Availability</dt>
                    <dd className="mt-0.5 capitalize text-[#0D0F12]">
                      {prod.availability.replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Last Updated</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">{formatDate(prod.updatedAt || prod.createdAt)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Review Notes</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">{prod.reviewNotes || '—'}</dd>
                  </div>
                  {prod.reviewedByAdminUid && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#525866]">Reviewed By Admin UID</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                        {prod.reviewedByAdminUid}
                      </dd>
                    </div>
                  )}
                </dl>
              </Card>

              {/* Owning Supplier */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-2">Owning Supplier</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#525866]">Supplier Name</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">
                      {detail.owningSupplier?.businessName || prod.supplierDisplayName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Supplier ID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {prod.supplierId || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Supplier Status</dt>
                    <dd className="mt-0.5 capitalize text-[#0D0F12]">
                      {prod.owningSupplierStatus.replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Suspension Barrier</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {prod.suspensionBarrierActive ? 'Active' : 'Clear'}
                    </dd>
                  </div>
                </dl>
              </Card>

              {/* Audit History */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-3 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#525866]" aria-hidden="true" />
                    Moderation Audit History
                  </h3>
                  {detail.auditHistory.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No audit entries recorded for this product ID.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                      {detail.auditHistory.map((item) => (
                        <li key={item.logId} className="py-2 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-medium text-[#0D0F12]">
                              {item.action}
                            </span>
                            <span className="font-mono text-[11px] text-[#525866] whitespace-nowrap">
                              {formatDate(item.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#525866]">{item.summary || '—'}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
