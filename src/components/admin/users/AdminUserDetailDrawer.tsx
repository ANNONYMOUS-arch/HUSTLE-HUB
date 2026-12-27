import { useEffect } from 'react';
import { ShieldCheck, Store, X } from 'lucide-react';
import { Alert, Card, CardBody } from '../../../design-system';
import type { AdminUserDetailResponse } from '../../../lib/adminAnalytics';
import { formatKoboAsNaira } from '../../../lib/payments';

export interface AdminUserDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminUserDetailResponse | null;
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

export function AdminUserDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
}: AdminUserDetailDrawerProps) {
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
      aria-label="User account details"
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
              {detail?.user.fullName || 'User Details'}
            </h2>
            <p className="text-[11px] font-mono text-[#525866] truncate">
              Read-only inspection · Sandbox
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user details"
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
            <Alert tone="error" title="Unable to load user details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && (
            <>
              <div className="rounded-lg bg-white border border-[#E5E5E0] px-4 py-2.5 text-xs text-[#525866]">
                Read-only view. Account suspension, role edits, plan overrides, and balance
                changes are disabled in Phase 4.3.
              </div>

              {detail.truncatedSources.length > 0 && (
                <Alert tone="warning" title="Partial history loaded">
                  Bounded scan reached for: {detail.truncatedSources.join(', ')}.
                </Alert>
              )}

              {/* Account Identity */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">Account Profile</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[#525866]">Full Name</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">
                      {detail.user.fullName || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Email</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12] break-all">
                      {detail.user.email || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[#525866]">Firebase UID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {detail.user.uid}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Account Type</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                      {detail.user.role}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Email Verification</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">
                      {detail.user.emailVerified ? 'Verified' : 'Unverified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Registered</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {formatDate(detail.user.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Onboarding</dt>
                    <dd className="mt-0.5 font-medium text-[#0D0F12]">
                      {detail.user.onboardingCompleted ? 'Completed' : 'In progress'}
                    </dd>
                  </div>
                </dl>
              </Card>

              {/* Subscription Summary */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">
                  Subscription Status & Plan
                </h3>
                {detail.subscription.record ? (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                    <div>
                      <dt className="text-[#525866]">Plan</dt>
                      <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                        {detail.subscription.record.planId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Effective Status</dt>
                      <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                        {detail.subscription.record.effectiveStatus}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Billing Interval</dt>
                      <dd className="mt-0.5 font-medium text-[#0D0F12] capitalize">
                        {detail.subscription.record.billingPeriod}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Amount (Last Cycle)</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        {formatKoboAsNaira(detail.subscription.record.amountKobo)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Started</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        {formatDate(detail.subscription.record.startedAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Expires</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        {formatDate(detail.subscription.record.expiresAt)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-[#525866]">Renewal / Promo</dt>
                      <dd className="mt-0.5 text-[#0D0F12]">
                        {detail.subscription.record.cancelAtPeriodEnd
                          ? 'Cancellation scheduled at period end'
                          : 'Active billing record'}{' '}
                        ·{' '}
                        {detail.subscription.record.introPromoRedeemed
                          ? '15% intro promo redeemed'
                          : '15% intro promo not redeemed'}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-xs text-[#525866]">
                    No subscription record found for this account.
                  </p>
                )}
              </Card>

              {/* Store Summary */}
              <Card padding="md">
                <div className="flex items-center gap-2 mb-3">
                  <Store className="w-4 h-4 text-[#525866]" aria-hidden="true" />
                  <h3 className="text-xs font-semibold text-[#0D0F12]">Store Information</h3>
                </div>
                {detail.store ? (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                    <div>
                      <dt className="text-[#525866]">Store Name</dt>
                      <dd className="mt-0.5 font-medium text-[#0D0F12]">
                        {detail.store.storeName || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Slug</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        {detail.store.storeSlug || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Wizard Step</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        Step {detail.store.wizardStep || 0} of 7
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525866]">Last Updated</dt>
                      <dd className="mt-0.5 font-mono text-[#0D0F12]">
                        {formatDate(detail.store.updatedAt)}
                      </dd>
                    </div>
                    {detail.store.description && (
                      <div className="sm:col-span-2">
                        <dt className="text-[#525866]">Description</dt>
                        <dd className="mt-0.5 text-[#0D0F12]">{detail.store.description}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="text-xs text-[#525866]">No storefront draft created yet.</p>
                )}
              </Card>

              {/* Order History Summary */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">Order History Summary</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                  {[
                    { label: 'Total', value: detail.orderSummary.totalOrders },
                    { label: 'Completed', value: detail.orderSummary.completedOrders },
                    { label: 'Pending', value: detail.orderSummary.pendingOrders },
                    { label: 'Failed', value: detail.orderSummary.failedOrders },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg bg-[#F8F8F6] border border-[#E5E5E0] px-3 py-2"
                    >
                      <p className="text-[11px] text-[#525866]">{stat.label}</p>
                      <p className="font-mono text-sm font-bold text-[#0D0F12] tabular-nums">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#525866] mb-3">
                  Recorded order volume:{' '}
                  <span className="font-mono font-semibold text-[#0D0F12]">
                    {formatKoboAsNaira(detail.orderSummary.totalVolumeKobo)}
                  </span>{' '}
                  · Refunded: {detail.orderSummary.refundedOrders}
                </p>

                {detail.orderSummary.recentOrders.length === 0 ? (
                  <p className="text-xs text-[#525866]">No orders associated with this reseller.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="border-b border-[#E5E5E0] text-[#525866]">
                          <th className="py-1.5 pr-2 font-semibold">Order</th>
                          <th className="py-1.5 pr-2 font-semibold">Product</th>
                          <th className="py-1.5 pr-2 font-semibold">Status</th>
                          <th className="py-1.5 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E0]/70">
                        {detail.orderSummary.recentOrders.map((ord) => (
                          <tr key={ord.orderId}>
                            <td className="py-1.5 pr-2 font-mono text-[#0D0F12] whitespace-nowrap">
                              {ord.orderId}
                            </td>
                            <td className="py-1.5 pr-2 text-[#0D0F12] truncate max-w-[140px]">
                              {ord.productName || ord.category || '—'}
                            </td>
                            <td className="py-1.5 pr-2 text-[#525866] capitalize whitespace-nowrap">
                              {ord.orderStatus.replace(/_/g, ' ')}
                            </td>
                            <td className="py-1.5 font-mono text-[#0D0F12] text-right whitespace-nowrap tabular-nums">
                              {formatKoboAsNaira(ord.totalAmountKobo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Policy Acceptances */}
              <Card padding="md">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="w-4 h-4 text-[#525866]" aria-hidden="true" />
                  <h3 className="text-xs font-semibold text-[#0D0F12]">
                    Policy Acceptance History
                  </h3>
                </div>
                {detail.policyAcceptances.length === 0 ? (
                  <p className="text-xs text-[#525866]">No policy acceptance records found.</p>
                ) : (
                  <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                    {detail.policyAcceptances.map((acc) => (
                      <li key={acc.acceptanceId} className="py-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#0D0F12]">
                            {acc.policyVersion || acc.policyType}
                          </p>
                          <p className="text-[11px] text-[#525866]">
                            Source: {acc.acceptanceSource || 'recorded'}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#525866] whitespace-nowrap">
                          {formatDate(acc.acceptedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Recent Account Activity */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-3">
                    Recent Account Activity
                  </h3>
                  {detail.recentActivity.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No audit activity entries linked to this account.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                      {detail.recentActivity.map((act) => (
                        <li key={act.logId} className="py-2 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-medium text-[#0D0F12]">
                              {act.action}
                            </span>
                            <span className="font-mono text-[11px] text-[#525866] whitespace-nowrap">
                              {formatDate(act.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#525866]">{act.summary || '—'}</p>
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
