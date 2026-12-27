import { useEffect } from 'react';
import { Lock, X } from 'lucide-react';
import { Alert, Badge, Card, CardBody } from '../../../design-system';
import type { AdminWalletDetailResponse } from '../../../lib/adminFinance';
import { formatKoboAsNaira } from '../../../lib/payments';
import {
  financeStatusTone,
  formatFinanceDateTime,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminWalletDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminWalletDetailResponse | null;
  loading: boolean;
  error: string | null;
}

export function AdminWalletDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
}: AdminWalletDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const wallet = detail?.wallet ?? null;
  const summary = detail?.summary ?? null;
  const reconciliation = detail?.reconciliation ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Wallet details"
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
              {wallet?.storeName || wallet?.ownerName || wallet?.resellerId || 'Wallet Details'}
            </h2>
            <p className="text-[11px] text-[#525866] flex items-center gap-1.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Read-only · Ledger-derived · Sandbox</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet details"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-36 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
            </div>
          )}

          {error && (
            <Alert tone="error" title="Unable to load wallet details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && wallet && summary && reconciliation && (
            <>
              {detail.truncatedSources.length > 0 && (
                <Alert tone="warning" title="Reconciliation may be incomplete">
                  Scan cap reached for:{' '}
                  <span className="font-mono">{detail.truncatedSources.join(', ')}</span>.
                </Alert>
              )}

              <Card padding="md">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[11px] text-[#525866]">
                      Derived Available Balance ({wallet.currency})
                    </p>
                    <p className="text-2xl font-bold font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wallet.availableBalanceKobo)}
                    </p>
                  </div>
                  <Badge tone={financeStatusTone(wallet.walletStatus)}>
                    {humanizeFinanceLabel(wallet.walletStatus)}
                  </Badge>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-[#E5E5E0]/70 pt-3">
                  <div>
                    <dt className="text-[#525866]">Reseller ID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {wallet.resellerId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Owner</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {wallet.ownerName || '—'}
                      {wallet.ownerEmail && (
                        <span className="block text-[11px] text-[#525866]">
                          {wallet.ownerEmail}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Pending Earnings</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.pendingEarningsKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Reserved for Withdrawal</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.reservedForWithdrawalKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Total Completed Earnings</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.totalCompletedEarningsKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Total Withdrawals</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.totalWithdrawalsKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Gross Sales (Ledger)</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.grossSalesKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Refund Adjustments</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.refundAdjustmentsKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Manual Adjustments (Net)</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(summary.adjustmentsNetKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Last Ledger Activity</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12]">
                      {formatFinanceDateTime(wallet.lastActivityAt)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-[11px] text-[#525866] bg-[#F8F8F6] rounded-lg px-3 py-2 border border-[#E5E5E0]/70">
                  {detail.dataModelNote}
                </p>
              </Card>

              {/* Informational Reconciliation Report (Zero Auto-Fix Controls) */}
              <Card padding="md">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#0D0F12]">
                      Reconciliation Comparison (Informational Only)
                    </h3>
                    <p className="text-[11px] text-[#525866]">
                      Checked {reconciliation.checkedTransactionCount} ledger tx ·{' '}
                      {reconciliation.checkedOrderCount} orders ·{' '}
                      {reconciliation.checkedWithdrawalCount} withdrawals
                    </p>
                  </div>
                  <Badge
                    tone={
                      reconciliation.errorCount > 0
                        ? 'red'
                        : reconciliation.warningCount > 0
                          ? 'yellow'
                          : 'emerald'
                    }
                  >
                    {reconciliation.errorCount > 0
                      ? `${reconciliation.errorCount} Error${reconciliation.errorCount === 1 ? '' : 's'}`
                      : reconciliation.warningCount > 0
                        ? `${reconciliation.warningCount} Warning${reconciliation.warningCount === 1 ? '' : 's'}`
                        : 'Reconciled'}
                  </Badge>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs border-t border-[#E5E5E0]/70 pt-3">
                  <div>
                    <dt className="text-[#525866]">Raw Available (Unclamped)</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison.rawAvailableBalanceKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Clamped Summary Available</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison.clampedWalletAvailableKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Raw Pending (Unclamped)</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison.rawPendingEarningsKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Clamped Summary Pending</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison.clampedWalletPendingKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Expected Active Withdrawal Reserve</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison
                          .expectedActiveWithdrawalReservedKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Actual Ledger Reserved</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.walletSummaryComparison.actualLedgerReservedKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Ledger Platform Fee Revenue</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.feeReconciliation.ledgerPlatformFeeRevenueKobo,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Ledger Gateway Fee (Est.)</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(
                        reconciliation.feeReconciliation.ledgerPaymentProcessingFeeKobo,
                      )}
                    </dd>
                  </div>
                </dl>

                {reconciliation.discrepancies.length > 0 ? (
                  <div className="mt-3 pt-3 border-t border-[#E5E5E0]/70 space-y-2">
                    <p className="text-[11px] font-semibold text-[#0D0F12]">
                      Detected Discrepancies ({reconciliation.discrepancies.length})
                    </p>
                    <ul className="space-y-2">
                      {reconciliation.discrepancies.map((d, idx) => (
                        <li
                          key={`${d.code}-${d.resourceId}-${idx}`}
                          className="rounded-lg border border-[#E5E5E0] bg-[#F8F8F6] p-2.5 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#0D0F12]">
                              {d.code}
                            </span>
                            <Badge tone={d.severity === 'error' ? 'red' : 'yellow'}>
                              {d.severity}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-[#525866]">{d.message}</p>
                          {(d.expectedKobo !== undefined || d.actualKobo !== undefined) && (
                            <p className="font-mono text-[10px] text-[#525866] tabular-nums">
                              Expected:{' '}
                              {d.expectedKobo !== undefined
                                ? formatKoboAsNaira(d.expectedKobo)
                                : '—'}{' '}
                              · Actual:{' '}
                              {d.actualKobo !== undefined ? formatKoboAsNaira(d.actualKobo) : '—'}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="mt-3 pt-3 border-t border-[#E5E5E0]/70 text-[11px] text-[#525866]">
                    No discrepancies detected between ledger accounts, orders, and withdrawals.
                  </p>
                )}
              </Card>

              {/* Withdrawals Linked to Wallet */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-2">
                  Withdrawal Requests ({detail.withdrawals.length})
                </h3>
                {detail.withdrawals.length === 0 ? (
                  <p className="text-xs text-[#525866]">
                    No withdrawal requests recorded for this reseller.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                    {detail.withdrawals.map((wd) => (
                      <li
                        key={wd.withdrawalId}
                        className="py-2 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-medium text-[#0D0F12]">
                            {wd.withdrawalId}
                          </p>
                          <p className="text-[11px] text-[#525866]">
                            {wd.bankName} ({wd.maskedAccountNumber}) ·{' '}
                            {formatFinanceDateTime(wd.requestedAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-[11px] text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(wd.grossAmountKobo)}
                          </p>
                          <Badge tone={financeStatusTone(wd.status)}>
                            {humanizeFinanceLabel(wd.status)}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Ledger History */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-2.5">
                    Ledger Transactions ({detail.ledgerTransactions.length})
                  </h3>
                  {detail.ledgerTransactions.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No posted ledger transactions recorded for this reseller.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {detail.ledgerTransactions.map((ltx) => (
                        <div
                          key={ltx.transactionId}
                          className="rounded-lg border border-[#E5E5E0] p-3 text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#0D0F12]">
                              {ltx.transactionId}
                            </span>
                            <span className="font-mono text-[11px] text-[#525866]">
                              {humanizeFinanceLabel(ltx.category)} ·{' '}
                              {formatFinanceDateTime(ltx.occurredAt)}
                            </span>
                          </div>
                          {ltx.description && (
                            <p className="text-[11px] text-[#525866]">{ltx.description}</p>
                          )}
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="border-b border-[#E5E5E0] text-[#525866]">
                                <th className="py-1 pr-2 font-medium">Account</th>
                                <th className="py-1 pr-2 font-medium">Direction</th>
                                <th className="py-1 font-medium text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5E5E0]/60">
                              {ltx.entries.map((line, idx) => (
                                <tr key={`${ltx.transactionId}-${idx}`}>
                                  <td className="py-1 pr-2 font-mono text-[#0D0F12]">
                                    {line.accountCode}
                                  </td>
                                  <td className="py-1 pr-2 capitalize text-[#525866]">
                                    {line.direction}
                                  </td>
                                  <td className="py-1 font-mono text-right text-[#0D0F12] tabular-nums">
                                    {formatKoboAsNaira(line.amountKobo)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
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
