import { useEffect } from 'react';
import { Ban, Check, ShieldAlert, X, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type {
  AdminSupplierDetailResponse,
  AdminSupplierRow,
} from '../../../lib/adminGovernance';
import { formatKoboAsNaira } from '../../../lib/payments';

export type SupplierModerationDecision = 'approved' | 'rejected' | 'suspended';

export interface AdminSupplierDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminSupplierDetailResponse | null;
  loading: boolean;
  error: string | null;
  actionBusy: boolean;
  onRequestAction: (supplier: AdminSupplierRow, decision: SupplierModerationDecision) => void;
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

function statusBadgeTone(status: AdminSupplierRow['approvalStatus']): 'emerald' | 'red' | 'yellow' {
  if (status === 'approved') return 'emerald';
  if (status === 'rejected' || status === 'suspended') return 'red';
  return 'yellow';
}

export function AdminSupplierDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
  actionBusy,
  onRequestAction,
}: AdminSupplierDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sup = detail?.supplier ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Supplier details"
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
              {sup?.businessName || 'Supplier Details'}
            </h2>
            <p className="text-[11px] font-mono text-[#525866] truncate">
              {sup ? `${sup.supplierId} · Sandbox` : 'Loading supplier profile'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close supplier details"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
            </div>
          )}

          {error && (
            <Alert tone="error" title="Unable to load supplier details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && sup && (
            <>
              {detail.truncatedSources.length > 0 && (
                <Alert tone="warning" title="Incomplete history loaded">
                  Bounded scan cap reached for:{' '}
                  <span className="font-mono">{detail.truncatedSources.join(', ')}</span>.
                </Alert>
              )}

              {detail.suspensionBarrier?.active && (
                <Alert tone="warning" title="Operational suspension barrier active">
                  New sales and catalog visibility for this supplier are blocked while{' '}
                  <span className="font-mono">suspendedSuppliers/{sup.supplierId}</span> is active.
                  {detail.suspensionBarrier.deactivationComplete === false &&
                    ' Previous product deactivation did not finish — run Suspend again to resume.'}
                  {detail.suspensionBarrier.reason ? ` Reason: ${detail.suspensionBarrier.reason}` : ''}
                </Alert>
              )}

              {/* Moderation Actions */}
              <Card padding="md">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#525866]">Current Status:</span>
                    <Badge tone={statusBadgeTone(sup.approvalStatus)}>
                      {sup.approvalStatus.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={actionBusy || sup.approvalStatus === 'approved'}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                      onClick={() => onRequestAction(sup, 'approved')}
                    >
                      {sup.approvalStatus === 'suspended' ? 'Re-approve' : 'Approve'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        actionBusy ||
                        (sup.approvalStatus === 'suspended' &&
                          detail.suspensionBarrier?.deactivationComplete !== false)
                      }
                      leftIcon={<Ban className="w-3.5 h-3.5" />}
                      onClick={() => onRequestAction(sup, 'suspended')}
                    >
                      {detail.suspensionBarrier?.deactivationComplete === false
                        ? 'Resume Suspend'
                        : 'Suspend'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actionBusy || sup.approvalStatus === 'rejected'}
                      leftIcon={<XCircle className="w-3.5 h-3.5" />}
                      onClick={() => onRequestAction(sup, 'rejected')}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Profile */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">Supplier Profile</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#525866]">Business Name</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">{sup.businessName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Owner UID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {sup.ownerUid}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Contact Email</dt>
                    <dd className="mt-0.5 text-[#0D0F12] break-all">{sup.contactEmail || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Contact Phone</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">{sup.contactPhone || '—'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Supported Categories</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {sup.categoriesSupported.length > 0
                        ? sup.categoriesSupported.join(', ')
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Compliance Attestation</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {sup.complianceAttestationAccepted ? 'Accepted' : 'Not recorded'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Last Updated</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">{formatDate(sup.updatedAt)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Review Notes</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">{sup.reviewNotes || '—'}</dd>
                  </div>
                </dl>
              </Card>

              {/* Submitted Products */}
              <Card>
                <CardBody>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-semibold text-[#0D0F12]">
                      Submitted Products ({detail.submittedProducts.length})
                    </h3>
                    <span className="text-[11px] font-mono text-[#525866]">
                      {sup.activeProductCount} active · {sup.pendingProductCount} pending ·{' '}
                      {sup.draftProductCount} draft
                    </span>
                  </div>
                  {detail.submittedProducts.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No products submitted by this supplier yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="border-b border-[#E5E5E0] text-[#525866]">
                            <th className="py-1.5 pr-2 font-semibold">Product</th>
                            <th className="py-1.5 pr-2 font-semibold">Category</th>
                            <th className="py-1.5 pr-2 font-semibold">Cost / Suggested</th>
                            <th className="py-1.5 pr-2 font-semibold">Status</th>
                            <th className="py-1.5 font-semibold text-right">Sellable</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E0]/70">
                          {detail.submittedProducts.map((prod) => (
                            <tr key={prod.productId}>
                              <td className="py-2 pr-2 font-medium text-[#0D0F12] min-w-[140px]">
                                <p>{prod.name}</p>
                                <p className="font-mono text-[10px] text-[#525866]">
                                  {prod.productId}
                                </p>
                              </td>
                              <td className="py-2 pr-2 text-[#525866]">
                                {prod.category}
                                {prod.deferredCategory && (
                                  <span className="block text-[10px] text-[#991B1B] font-medium">
                                    Deferred
                                  </span>
                                )}
                              </td>
                              <td className="py-2 pr-2 font-mono text-[#0D0F12] whitespace-nowrap tabular-nums">
                                {formatKoboAsNaira(prod.supplierCostKobo)} /{' '}
                                {formatKoboAsNaira(prod.suggestedSellingPriceKobo)}
                              </td>
                              <td className="py-2 pr-2 capitalize text-[#0D0F12] whitespace-nowrap">
                                {prod.status.replace(/_/g, ' ')}
                              </td>
                              <td className="py-2 text-right whitespace-nowrap">
                                {prod.sellable ? (
                                  <span className="text-[#065F46] font-semibold">Yes</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[#991B1B] font-medium">
                                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                                    No
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardBody>
              </Card>

              {/* Activity History */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">
                    Supplier Activity History
                  </h3>
                  {detail.activityHistory.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No activity entries recorded in <span className="font-mono">supplierActivity</span>.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                      {detail.activityHistory.map((item) => (
                        <li key={item.activityId} className="py-2 space-y-0.5">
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
