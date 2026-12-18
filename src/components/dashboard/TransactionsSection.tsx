import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Receipt, RefreshCw, Search } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import type { LedgerFilterCategory, LedgerTransactionRecord } from '../../lib/ledger';
import { formatKoboAsNaira } from '../../lib/payments';

const LEDGER_FILTERS: Array<{ id: LedgerFilterCategory; label: string }> = [
  { id: 'all', label: 'All Entries' },
  { id: 'earnings', label: 'Earnings' },
  { id: 'pending', label: 'Pending' },
  { id: 'refunds', label: 'Refunds' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'adjustments', label: 'Adjustments' },
];

export function TransactionsSection() {
  const { getIdToken } = useAuth();
  const [filter, setFilter] = useState<LedgerFilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [transactions, setTransactions] = useState<LedgerTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<LedgerTransactionRecord | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const params = new URLSearchParams();
      params.set('filter', filter);
      if (searchQuery.trim()) {
        params.set('search', searchQuery.trim());
      }
      const res = await apiRequest<{ transactions: LedgerTransactionRecord[] }>(
        `/api/v1/ledger/transactions?${params.toString()}`,
        { idToken: token },
      );
      setTransactions(res.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch ledger transactions.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, filter, searchQuery]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const getCategoryTone = (cat: LedgerTransactionRecord['category']) => {
    if (cat === 'settlement_release' || cat === 'reseller_margin') return 'emerald' as const;
    if (cat === 'refund_reversal') return 'red' as const;
    if (
      cat === 'withdrawal_reservation' ||
      cat === 'withdrawal_completion' ||
      cat === 'withdrawal_release'
    ) {
      return 'navy' as const;
    }
    return 'yellow' as const;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M6 Immutable Accounting Ledger"
        title="Ledger Transactions"
        description="Inspect balanced debit/credit journal postings for every sandbox order payment, settlement release, refund reversal, withdrawal reservation, and admin adjustment."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadTransactions()}
          >
            Refresh Journal
          </Button>
        }
      />

      {error && (
        <Alert tone="error" title="Unable to load transactions">
          {error}
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Posted Double-Entry Records"
          description="Every posted entry satisfies Sum(Debits) === Sum(Credits) in integer kobo and cannot be edited or deleted."
        />
        <CardBody className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {LEDGER_FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-[#0D0F12] text-white'
                      : 'bg-[#F8F8F6] text-[#525866] hover:text-[#0D0F12]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="w-full md:w-72">
              <Input
                label=""
                placeholder="Search tx ID, order ID, description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftAdornment={<Search className="w-3.5 h-3.5" />}
              />
            </div>
          </div>

          {loading ? (
            <LoadingState rows={4} label="Loading ledger journal..." />
          ) : transactions.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-5 h-5" />}
              title="No ledger transactions match this filter"
              description="Customer sandbox payments, order settlements, and withdrawal reservations will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Transaction ID</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Description &amp; Reference</th>
                    <th className="py-2.5 pr-4 text-right">Journal Volume</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0] text-sm">
                  {transactions.map((tx) => (
                    <tr key={tx.transactionId} className="hover:bg-[#F8F8F6]">
                      <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12] whitespace-nowrap">
                        {tx.transactionId}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <Badge tone={getCategoryTone(tx.category)}>{tx.category}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#0D0F12] text-xs sm:text-sm">{tx.description}</p>
                        <p className="text-[11px] font-mono text-[#525866]">
                          {tx.orderId ? `Order: ${tx.orderId}` : ''}
                          {tx.withdrawalId ? ` Withdrawal: ${tx.withdrawalId}` : ''}
                          {tx.reversalOfTransactionId ? ` Reverses: ${tx.reversalOfTransactionId}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-[#0D0F12] whitespace-nowrap">
                        {formatKoboAsNaira(tx.totalDebitKobo)}
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-[#525866] whitespace-nowrap">
                        {tx.occurredAt.slice(0, 10)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedTx(tx)}
                        >
                          Journal
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Journal Entry ${selectedTx.transactionId}` : 'Journal Entry'}
        description={
          selectedTx
            ? `${selectedTx.category} · Posted ${selectedTx.occurredAt} (Immutable Sandbox Ledger)`
            : ''
        }
        footer={
          <Button variant="primary" size="sm" onClick={() => setSelectedTx(null)}>
            Close Inspector
          </Button>
        }
      >
        {selectedTx && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] space-y-1">
              <p className="font-semibold text-[#0D0F12]">{selectedTx.description}</p>
              <p className="font-mono text-[#525866]">
                Debits = {formatKoboAsNaira(selectedTx.totalDebitKobo)} · Credits ={' '}
                {formatKoboAsNaira(selectedTx.totalCreditKobo)} (Balanced)
              </p>
              {selectedTx.reversalOfTransactionId && (
                <p className="font-mono text-[#DC2626]">
                  Reversal of: {selectedTx.reversalOfTransactionId}
                </p>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[11px] font-semibold text-[#525866]">
                    <th className="py-2 pr-3">Account Code</th>
                    <th className="py-2 pr-3">Memo</th>
                    <th className="py-2 pr-3 text-right">Debit</th>
                    <th className="py-2 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {selectedTx.entries.map((line, idx) => (
                    <tr key={`${line.accountCode}-${idx}`}>
                      <td className="py-2 pr-3 font-mono font-semibold text-[#0D0F12]">
                        {line.accountCode}
                      </td>
                      <td className="py-2 pr-3 text-[#525866]">{line.memo}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#0D0F12]">
                        {line.direction === 'debit' ? formatKoboAsNaira(line.amountKobo) : '—'}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#065F46]">
                        {line.direction === 'credit' ? formatKoboAsNaira(line.amountKobo) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
