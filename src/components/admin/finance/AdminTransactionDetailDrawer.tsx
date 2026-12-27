import { useEffect } from 'react';
import { Lock, X } from 'lucide-react';
import { Alert, Badge, Card, CardBody } from '../../../design-system';
import type { AdminFinanceTransactionDetailResponse } from '../../../lib/adminFinance';
import { formatKoboAsNaira } from '../../../lib/payments';
import {
  financeStatusTone,
  formatFinanceDateTime,
  humanizeFinanceLabel,
} from './financeUiHelpers';

export interface AdminTransactionDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detail: AdminFinanceTransactionDetailResponse | null;
  loading: boolean;
  error: string | null;
}

export function AdminTransactionDetailDrawer({
  open,
  onClose,
  detail,
  loading,
  error,
}: AdminTransactionDetailDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tx = detail?.transaction ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction details"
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
              {tx?.reference || 'Transaction Details'}
            </h2>
            <p className="text-[11px] text-[#525866] flex items-center gap-1.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Read-only · Sandbox · {tx ? humanizeFinanceLabel(tx.sourceType) : 'Loading'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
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
            <Alert tone="error" title="Unable to load transaction details">
              {error}
            </Alert>
          )}

          {!loading && !error && detail && tx && (
            <>
              <Card padding="md">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[11px] text-[#525866]">Recorded Amount ({tx.currency})</p>
                    <p className="text-2xl font-bold font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(tx.amountKobo)}
                    </p>
                  </div>
                  <Badge tone={financeStatusTone(tx.status)}>
                    {humanizeFinanceLabel(tx.status)}
                  </Badge>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-[#E5E5E0]/70 pt-3">
                  <div>
                    <dt className="text-[#525866]">Reference</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                      {tx.reference}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Transaction Type</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {humanizeFinanceLabel(tx.transactionType)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">User / Reseller</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {tx.userDisplayName || '—'}
                      {tx.userEmail && (
                        <span className="block text-[11px] text-[#525866]">{tx.userEmail}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Provider</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {humanizeFinanceLabel(tx.paymentProvider)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Occurred At</dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12]">
                      {formatFinanceDateTime(tx.occurredAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Recorded Platform Fee</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {tx.recordedPlatformFeeKobo !== null
                        ? formatKoboAsNaira(tx.recordedPlatformFeeKobo)
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Recorded Gateway Fee</dt>
                    <dd className="mt-0.5 font-mono text-[#0D0F12] tabular-nums">
                      {tx.recordedGatewayFeeKobo !== null
                        ? `${formatKoboAsNaira(tx.recordedGatewayFeeKobo)}${tx.gatewayFeeEstimated ? ' (est.)' : ''}`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#525866]">Live Charge Executed</dt>
                    <dd className="mt-0.5 text-[#0D0F12]">
                      {tx.liveChargeExecuted ? 'Yes' : 'No (sandbox)'}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-[11px] text-[#525866] bg-[#F8F8F6] rounded-lg px-3 py-2 border border-[#E5E5E0]/70">
                  {detail.feeSnapshotNote}
                </p>
              </Card>

              {/* Safe Source Record Summary */}
              <Card padding="md">
                <h3 className="text-xs font-semibold text-[#0D0F12] mb-2.5">
                  Source Record Summary
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  {Object.entries(detail.rawSummary).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[#525866]">{humanizeFinanceLabel(k)}</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-[#0D0F12] break-all">
                        {v === null || v === ''
                          ? '—'
                          : typeof v === 'boolean'
                            ? v
                              ? 'Yes'
                              : 'No'
                            : k.endsWith('Kobo') && typeof v === 'number'
                              ? formatKoboAsNaira(v)
                              : String(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Card>

              {/* Linked Records */}
              {detail.linkedRecords.length > 0 && (
                <Card padding="md">
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-2">
                    Associated Records
                  </h3>
                  <ul className="divide-y divide-[#E5E5E0]/70 text-xs">
                    {detail.linkedRecords.map((rec) => (
                      <li
                        key={`${rec.sourceType}:${rec.id}`}
                        className="py-2 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-mono text-[11px] font-medium text-[#0D0F12]">
                            {rec.reference}
                          </p>
                          <p className="text-[11px] text-[#525866]">
                            {humanizeFinanceLabel(rec.sourceType)} ·{' '}
                            {formatFinanceDateTime(rec.occurredAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-[11px] text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(rec.amountKobo)}
                          </p>
                          <Badge tone={financeStatusTone(rec.status)}>
                            {humanizeFinanceLabel(rec.status)}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {/* Linked Ledger Entries */}
              <Card>
                <CardBody>
                  <h3 className="text-xs font-semibold text-[#0D0F12] mb-2.5">
                    Linked Double-Entry Ledger Transactions ({detail.linkedLedgerTransactions.length})
                  </h3>
                  {detail.linkedLedgerTransactions.length === 0 ? (
                    <p className="text-xs text-[#525866]">
                      No posted ledger transactions are linked to this record.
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
