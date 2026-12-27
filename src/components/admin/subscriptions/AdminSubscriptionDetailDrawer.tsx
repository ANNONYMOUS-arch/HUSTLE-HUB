import { useEffect } from 'react';
import { X } from 'lucide-react';
import { Alert, Card, CardBody } from '../../../design-system';
import type { AdminSubscriptionDetailResponse } from '../../../lib/adminAnalytics';
import { formatKoboAsNaira } from '../../../lib/payments';

export interface AdminSubscriptionDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminSubscriptionDetailResponse | null;
  loading: boolean;
  error: string | null;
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

export function AdminSubscriptionDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
}: AdminSubscriptionDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Subscription details"
    >
      <div
        className="fixed inset-0 bg-[#0D0F12]/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-xl h-full bg-[#F8F8F6] border-l border-[#E5E5E0] flex flex-col shadow-xl">
        <div className="h-16 px-5 bg-white border-b border-[#E5E5E0] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-bold text-[#0D0F12] truncate">
              {detail?.subscription.subscriberName || detail?.subscription.uid || 'Subscription Details'}
            </h2>
            <p className="text-[11px] font-mono text-[#525866] truncate">
              Read-only · Server-verified sandbox record
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscription details"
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
            </div>
          )}

          {error && (
            <Alert tone="error" title="Unable to load subscription">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && (
            <>
              <div className="rounded-lg bg-white border border-[#E5E5E0] px-4 py-2.5 text-xs text-[#525866]">
                Read-only view. Payment verification is server-side only; manual status overrides
                are disabled.
              </div>

              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">Subscription Summary</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#525866]">Subscriber</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">
                      {detail.subscription.subscriberName || 'Unnamed account'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Email</dt>
                    <dd className="mt-0.5 text-[#0D0F12] break-all">
                      {detail.subscription.subscriberEmail || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">User UID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {detail.subscription.uid}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Plan & Interval</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                      {detail.subscription.planId} · {detail.subscription.billingPeriod}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Status</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                      {detail.subscription.effectiveStatus}
                      {detail.subscription.recordedStatus !== detail.subscription.effectiveStatus
                        ? ` (recorded: ${detail.subscription.recordedStatus})`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Charged Amount</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {formatKoboAsNaira(detail.subscription.amountKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Standard Renewal Rate</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {formatKoboAsNaira(detail.subscription.renewalAmountKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Started</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {formatDate(detail.subscription.startedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Expires</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {formatDate(detail.subscription.expiresAt)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Cancellation Status</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {detail.subscription.cancelAtPeriodEnd
                        ? `Cancelled at period end${detail.subscription.cancelledAt ? ` (${formatDate(detail.subscription.cancelledAt)})` : ''}`
                        : 'Not cancelled'}
                      {detail.subscription.cancellationReason
                        ? ` · ${detail.subscription.cancellationReason}`
                        : ''}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Entitlements Summary</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">{detail.entitlements.reason}</dd>
                  </div>
                </dl>
              </Card>

              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-1">
                    Associated Payment History
                  </h3>
                  <p className="text-[11px] text-[#525866] mb-3">
                    Cryptographic verification proofs (<span className="font-mono">serverProof</span>
                    ) are redacted server-side.
                  </p>
                  {detail.paymentsTruncated && (
                    <div className="mb-3">
                      <Alert tone="warning" title="Partial payment history">
                        Showing up to 100 payment attempts for this account.
                      </Alert>
                    </div>
                  )}
                  {detail.payments.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No subscription payment attempts recorded for this user.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="border-b border-[#E5E5E0] text-[#525866]">
                            <th className="py-1.5 pr-2 font-semibold">Reference</th>
                            <th className="py-1.5 pr-2 font-semibold">Plan</th>
                            <th className="py-1.5 pr-2 font-semibold">Amount</th>
                            <th className="py-1.5 pr-2 font-semibold">Status</th>
                            <th className="py-1.5 font-semibold text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E0]/70">
                          {detail.payments.map((pay) => (
                            <tr key={pay.reference}>
                              <td className="py-2 pr-2 font-mono text-[#0D0F12] whitespace-nowrap">
                                {pay.reference}
                              </td>
                              <td className="py-2 pr-2 capitalize text-[#0D0F12] whitespace-nowrap">
                                {pay.planId} · {pay.billingPeriod}
                              </td>
                              <td className="py-2 pr-2 font-mono text-[#0D0F12] whitespace-nowrap tabular-nums">
                                {formatKoboAsNaira(pay.amountKobo)}
                              </td>
                              <td className="py-2 pr-2 capitalize text-[#0D0F12] whitespace-nowrap">
                                {pay.status}
                              </td>
                              <td className="py-2 font-mono text-[#525866] text-right whitespace-nowrap">
                                {formatDate(pay.verifiedAt || pay.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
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
