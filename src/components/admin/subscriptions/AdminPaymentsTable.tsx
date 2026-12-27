import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Alert, Button, Card, CardBody } from '../../../design-system';
import type { AdminSubscriptionPaymentRow } from '../../../lib/adminAnalytics';
import { formatKoboAsNaira } from '../../../lib/payments';

export interface AdminPaymentsTableProps {
  items: AdminSubscriptionPaymentRow[];
  totalMatched: number;
  pageIndex: number;
  nextCursor: string | null;
  truncated: boolean;
  loading: boolean;
  error: string | null;
  onPrevPage: () => void;
  onNextPage: () => void;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPaymentsTable({
  items,
  totalMatched,
  pageIndex,
  nextCursor,
  truncated,
  loading,
  error,
  onPrevPage,
  onNextPage,
}: AdminPaymentsTableProps) {
  return (
    <div className="space-y-3">
      {error && (
        <Alert tone="error" title="Failed to load payment history">
          {error}
        </Alert>
      )}
      {truncated && (
        <Alert tone="warning" title="Bounded scan active">
          Payment history results are bounded to the latest admin scan window.
        </Alert>
      )}

      <Card>
        <CardBody>
          <p className="text-[11px] text-[#525866] mb-3">
            Read-only sandbox log · <span className="font-mono">serverProof</span> and internal
            idempotency keys are omitted. Payments cannot be manually marked as successful.
          </p>

          {loading ? (
            <div className="space-y-2 py-2" aria-busy="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 rounded bg-[#E5E5E0]/50 animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#0D0F12]">No subscription payments found</p>
              <p className="mt-1 text-xs text-[#525866]">
                Adjust your search or status/plan filters to inspect other records.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Reference</th>
                    <th className="py-2.5 pr-4 font-semibold">Subscriber</th>
                    <th className="py-2.5 pr-4 font-semibold">Plan / Interval</th>
                    <th className="py-2.5 pr-4 font-semibold">Amount</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={row.reference} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0D0F12] whitespace-nowrap">
                        {row.reference}
                      </td>
                      <td className="py-2.5 pr-4 min-w-[180px]">
                        <p className="font-medium text-[#0D0F12]">
                          {row.subscriberName || row.uid}
                        </p>
                        {row.subscriberEmail && (
                          <p className="text-[11px] text-[#525866] truncate">
                            {row.subscriberEmail}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-[#0D0F12] whitespace-nowrap">
                        {row.planId} · {row.billingPeriod}
                        {row.introPromoApplied && (
                          <span className="ml-1.5 text-[11px] text-[#525866]">(15% intro)</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#0D0F12] whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.amountKobo)}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-[#0D0F12] whitespace-nowrap">
                        {row.status}
                        {row.serverVerified ? ' · verified' : ''}
                      </td>
                      <td className="py-2.5 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatDateTime(row.verifiedAt || row.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} payment record{totalMatched === 1 ? '' : 's'} ·
              Page {pageIndex + 1}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                disabled={pageIndex === 0 || loading}
                onClick={onPrevPage}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                disabled={!nextCursor || loading}
                onClick={onNextPage}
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
