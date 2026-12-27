import { useEffect } from 'react';
import { Lock, X } from 'lucide-react';
import { Alert, Badge, Card, CardBody } from '../../../design-system';
import type { AdminWithdrawalDetailResponse } from '../../../lib/adminFinance';
import { formatKoboAsNaira } from '../../../lib/payments';
import {
  financeStatusTone,
  formatFinanceDateTime,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminWithdrawalDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminWithdrawalDetailResponse | null;
  loading: boolean;
  error: string | null;
}

export function AdminWithdrawalDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
}: AdminWithdrawalDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const wd = detail?.withdrawal ?? null;
  const bank = detail?.linkedBankAccount ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Withdrawal details"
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
              {wd?.withdrawalId || 'Withdrawal Details'}
            </h2>
            <p className="text-[11px] text-[#525866] flex items-center gap-1.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Read-only · Masked Payout Data · Sandbox</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdrawal details"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-28 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
              <div className="h-32 rounded-xl bg-white border border-[#E5E5E0] animate-pulse" />
            </div>
          )}

          {error && (
            <Alert tone="error" title="Unable to load withdrawal details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && wd && (
            <>
              <Card padding="md">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[11px] text-[#525866]">
                      Requested Gross Amount ({wd.currency})
                    </p>
                    <p className="text-2xl font-bold font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wd.grossAmountKobo)}
                    </p>
                  </div>
                  <Badge tone={financeStatusTone(wd.status)}>
                    {humanizeFinanceLabel(wd.status)}
                  </Badge>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-[#E5E5E0]/70 pt-3">
                  <div>
                    <dt className="text-[#525866]">Withdrawal ID</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {wd.withdrawalId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Reseller</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {wd.resellerName || wd.resellerId}
                      {wd.resellerEmail && (
                        <span className="block text-[11px] text-[#525866]">
                          {wd.resellerEmail}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Withdrawal Fee</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wd.feeKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Net Payout Amount</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wd.netPayoutKobo)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Requested At</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12]">
                      {formatFinanceDateTime(wd.requestedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Processing Date</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#525866]">
                      {wd.processingDate ? formatFinanceDateTime(wd.processingDate) : 'Unavailable'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Last Updated At</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12]">
                      {formatFinanceDateTime(wd.lastUpdatedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Live Payout Executed</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">No (sandbox)</dd>
                  </div>
                  {wd.reviewedByAdminUid && (
                    <div>
                      <dt className="text-[#525866]">Reviewed By (UID)</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                        {wd.reviewedByAdminUid}
                      </dd>
                    </div>
                  )}
                  {wd.rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#525866]">Rejection Reason</dt>
                      <dd className="mt-0.5 text-[#0D0F12]">{wd.rejectionReason}</dd>
                    </div>
                  )}
                  {wd.adminNote && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#525866]">Admin Note</dt>
                      <dd className="mt-0.5 text-[#0D0F12]">{wd.adminNote}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-3 space-y-1.5 text-[11px] text-[#525866] bg-[#F8F8F6] rounded-lg px-3 py-2 border border-[#E5E5E0]/70">
                  <p>{detail.processingDateNote}</p>
                  <p>{detail.maskingNote}</p>
                </div>
              </Card>

              {/* Masked Bank Account Summary */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-2.5">
                  Payout Bank Account (Masked)
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#525866]">Bank Name</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {bank?.bankName || wd.bankName || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Account Number</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {bank?.maskedAccountNumber || wd.maskedAccountNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Account Holder (Masked)</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12]">
                      {bank?.maskedAccountHolderName || wd.maskedAccountHolderName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Verification Status</dt>
                    <dd className="mt-0.5">
                      {bank ? (
                        <Badge tone={financeStatusTone(bank.verificationStatus)}>
                          {humanizeFinanceLabel(bank.verificationStatus)}
                        </Badge>
                      ) : (
                        <span className="text-[#525866]">Linked record unavailable</span>
                      )}
                    </dd>
                  </div>
                  {bank && (
                    <div>
                      <dt className="text-[#525866]">Default Payout Account</dt>
                      <dd className="mt-0.5 text-[#0D0F12]">{bank.isDefault ? 'Yes' : 'No'}</dd>
                    </div>
                  )}
                </dl>
              </Card>

              {/* Linked Ledger Entries */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-2.5">
                    Linked Double-Entry Ledger Transactions (
                    {detail.linkedLedgerTransactions.length})
                  </h3>
                  {detail.linkedLedgerTransactions.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No posted ledger transactions are linked to this withdrawal.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {detail.linkedLedgerTransactions.map((ltx) => (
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
