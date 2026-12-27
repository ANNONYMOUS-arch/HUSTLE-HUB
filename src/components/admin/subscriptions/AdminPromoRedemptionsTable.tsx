import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Alert, Button, Card, CardBody } from '../../../design-system';
import type { AdminPromoRedemptionRow } from '../../../lib/adminAnalytics';
import { formatKoboAsNaira } from '../../../lib/payments';

export interface AdminPromoRedemptionsTableProps {
  items: AdminPromoRedemptionRow[];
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

export function AdminPromoRedemptionsTable({
  items,
  totalMatched,
  pageIndex,
  nextCursor,
  truncated,
  loading,
  error,
  onPrevPage,
  onNextPage,
}: AdminPromoRedemptionsTableProps) {
  return (
    <div className="space-y-3">
      {error && (
        <Alert tone="error" title="Failed to load promotional redemptions">
          {error}
        </Alert>
      )}
      {truncated && (
        <Alert tone="warning" title="Bounded scan active">
          Promo redemption results are bounded to the latest admin scan window.
        </Alert>
      )}

      <Card>
        <CardBody>
          <p className="text-[11px] text-[#525866] mb-3">
            Read-only tracking for the 15% first-month promo (Starter ₦4,250 · Pro ₦15,300). Raw{' '}
            <span className="font-mono">emailHash</span> values are omitted server-side.
          </p>

          {loading ? (
            <div className="space-y-2 py-2" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 rounded bg-[#E5E5E0]/50 animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#0D0F12]">No promo redemptions recorded</p>
              <p className="mt-1 text-xs text-[#525866]">
                Introductory 15% first-month discount redemptions will appear here once redeemed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Promo Code</th>
                    <th className="py-2.5 pr-4 font-semibold">Subscriber</th>
                    <th className="py-2.5 pr-4 font-semibold">Plan</th>
                    <th className="py-2.5 pr-4 font-semibold">Original / Discount</th>
                    <th className="py-2.5 pr-4 font-semibold">Paid</th>
                    <th className="py-2.5 pr-4 font-semibold">Payment Ref</th>
                    <th className="py-2.5 font-semibold text-right">Redeemed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {items.map((row) => (
                    <tr key={row.redemptionId} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-2.5 pr-4 font-mono font-semibold text-[#0D0F12] whitespace-nowrap">
                        {row.promoCode}
                      </td>
                      <td className="py-2.5 pr-4 min-w-[160px]">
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
                        {row.planId}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#525866] whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.originalAmountKobo)} (−
                        {formatKoboAsNaira(row.discountAmountKobo)})
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-[#0D0F12] whitespace-nowrap tabular-nums">
                        {formatKoboAsNaira(row.discountedAmountKobo)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#525866] whitespace-nowrap">
                        {row.paymentRef || '—'}
                      </td>
                      <td className="py-2.5 font-mono text-[#525866] text-right whitespace-nowrap tabular-nums">
                        {formatDateTime(row.redeemedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#525866] tabular-nums">
              {totalMatched.toLocaleString('en-NG')} redemption{totalMatched === 1 ? '' : 's'} ·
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
