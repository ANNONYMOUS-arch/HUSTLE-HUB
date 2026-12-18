import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Calendar, RefreshCw, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  LoadingState,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import type {
  MonthlyStatementKobo,
  ProductEarningsBreakdownRow,
  ResellerWalletSummaryKobo,
} from '../../lib/ledger';
import { formatKoboAsNaira } from '../../lib/payments';

interface WalletApiResponse {
  sandboxMode: boolean;
  environment: string;
  currency: string;
  wallet: ResellerWalletSummaryKobo;
  currentMonthStatement: MonthlyStatementKobo;
  productBreakdown: ProductEarningsBreakdownRow[];
}

interface StatementsApiResponse {
  sandboxMode: boolean;
  statement: MonthlyStatementKobo;
  availableMonths: string[];
}

interface MoneySectionProps {
  onNavigateTransactions: () => void;
  onNavigateWithdrawals: () => void;
}

export function MoneySection({
  onNavigateTransactions,
  onNavigateWithdrawals,
}: MoneySectionProps) {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<ResellerWalletSummaryKobo | null>(null);
  const [statement, setStatement] = useState<MonthlyStatementKobo | null>(null);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [productBreakdown, setProductBreakdown] = useState<ProductEarningsBreakdownRow[]>([]);
  const [statementLoading, setStatementLoading] = useState(false);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const [walletRes, stmtRes] = await Promise.all([
        apiRequest<WalletApiResponse>('/api/v1/ledger/wallet', { idToken: token }),
        apiRequest<StatementsApiResponse>('/api/v1/ledger/statements', { idToken: token }),
      ]);
      setWallet(walletRes.wallet);
      setProductBreakdown(walletRes.productBreakdown);
      setStatement(stmtRes.statement);
      setAvailableMonths(stmtRes.availableMonths);
      setSelectedMonth(stmtRes.statement.monthKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reseller financial ledger.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const handleSelectMonth = async (monthKey: string) => {
    setSelectedMonth(monthKey);
    setStatementLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const stmtRes = await apiRequest<StatementsApiResponse>(
        `/api/v1/ledger/statements?month=${encodeURIComponent(monthKey)}`,
        { idToken: token },
      );
      setStatement(stmtRes.statement);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load monthly statement.');
    } finally {
      setStatementLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M6 Double-Entry Financial Ledger (Sandbox Mode)"
        title="Money &amp; Wallet Overview"
        description="Real-time integer kobo ledger balances reconciled from verified sandbox orders, settlements, refund reversals, and withdrawal holds."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadWallet()}
            >
              Refresh Ledger
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onNavigateTransactions}
            >
              View Transactions
            </Button>
            <Button
              variant="highlight"
              size="sm"
              rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
              onClick={onNavigateWithdrawals}
            >
              Sandbox Withdrawals
            </Button>
          </div>
        }
      />

      <Alert tone="info" title="SANDBOX LEDGER ACTIVE — NO LIVE BANK PAYOUTS">
        All amounts are computed server-side in integer kobo (1 NGN = 100 kobo) from immutable posted double-entry transactions. Demo sample cards on the Overview tab are separated from this persisted ledger.
      </Alert>

      {error && (
        <Alert tone="error" title="Ledger Sync Error">
          {error}
        </Alert>
      )}

      {loading && !wallet ? (
        <LoadingState rows={4} label="Loading double-entry ledger balances..." />
      ) : (
        <>
          {/* Core Wallet Balance Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card tone="dark" padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#D1D5DB]">Available Balance</span>
                <Wallet className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                {formatKoboAsNaira(wallet?.availableBalanceKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#D1D5DB]">
                Settled &amp; eligible for sandbox withdrawal
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Pending Earnings</span>
                <Badge tone="yellow">Unsettled</Badge>
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(wallet?.pendingEarningsKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                {wallet?.pendingSettlementOrderCount ?? 0} paid order(s) awaiting completion
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Earnings This Month</span>
                <TrendingUp className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(wallet?.earningsThisMonthKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                Lifetime settled: {formatKoboAsNaira(wallet?.totalCompletedEarningsKobo ?? 0)}
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Reserved / Payouts</span>
                <ShieldCheck className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(wallet?.reservedForWithdrawalKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">
                Settled withdrawals: {formatKoboAsNaira(wallet?.totalWithdrawalsKobo ?? 0)}
              </p>
            </Card>
          </div>

          {/* Pending vs Available Explanation + Ledger Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5">
              <CardHeader
                title="Pending vs. Available Balance Rules"
                description="How earnings unlock for withdrawal"
                action={<Badge tone="neutral">Double-Entry</Badge>}
              />
              <CardBody className="space-y-3 text-xs text-[#525866]">
                <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] space-y-1">
                  <p className="font-semibold text-[#0D0F12]">1. Customer Pays → Pending Earnings</p>
                  <p>
                    Verified payments debit Customer Clearing and allocate supplier cost, platform &amp; Paystack gateway fees, and your net margin into <span className="font-mono text-[#0D0F12]">reseller_pending_earnings</span>. Pending funds cannot be withdrawn.
                  </p>
                </div>
                <div className="p-3 rounded-[10px] bg-[#FEFCE8] border border-[#FDE047] space-y-1">
                  <p className="font-semibold text-[#0D0F12]">2. Order Completed → Available Balance</p>
                  <p>
                    Transitioning a paid order to <span className="font-mono">completed</span> posts an idempotent settlement releasing pending margin into <span className="font-mono text-[#0D0F12]">reseller_available_balance</span>.
                  </p>
                </div>
                <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] space-y-1">
                  <p className="font-semibold text-[#0D0F12]">3. Refunds &amp; Withdrawal Reservations</p>
                  <p>
                    Approved refunds post reversal entries referencing the original payment transaction. Pending withdrawals reserve available funds until approved or released.
                  </p>
                </div>

                <div className="pt-2 border-t border-[#E5E5E0] divide-y divide-[#E5E5E0]">
                  <div className="py-2 flex justify-between">
                    <span>Total Gross Customer Sales</span>
                    <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wallet?.grossSalesKobo ?? 0)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span>Supplier Acquisition Costs</span>
                    <span className="font-mono text-[#525866] tabular-nums">
                      {formatKoboAsNaira(wallet?.productCostsKobo ?? 0)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span>Platform &amp; Gateway Fees</span>
                    <span className="font-mono text-[#525866] tabular-nums">
                      {formatKoboAsNaira((wallet?.platformFeesKobo ?? 0) + (wallet?.paymentFeesKobo ?? 0))}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span>Refund Reversals Recorded</span>
                    <span className="font-mono text-[#DC2626] tabular-nums">
                      {formatKoboAsNaira(wallet?.refundAdjustmentsKobo ?? 0)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span>Net Admin Adjustments</span>
                    <span className="font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(wallet?.adjustmentsNetKobo ?? 0)}
                    </span>
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* Monthly Statement */}
            <Card className="lg:col-span-7">
              <CardHeader
                title="Monthly Financial Statement"
                description="Opening balance through closing available balance per calendar month"
                action={
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#525866]" aria-hidden="true" />
                    <select
                      aria-label="Select statement month"
                      value={selectedMonth}
                      onChange={(e) => void handleSelectMonth(e.target.value)}
                      className="h-9 rounded-[10px] border border-[#E5E5E0] bg-white px-3 text-xs font-semibold text-[#0D0F12] focus-visible:outline-2 focus-visible:outline-[#0D0F12]"
                    >
                      {(availableMonths.length > 0 ? availableMonths : [selectedMonth || '2026-12']).map(
                        (monthKey) => (
                          <option key={monthKey} value={monthKey}>
                            {monthKey}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                }
              />
              <CardBody>
                {statementLoading || !statement ? (
                  <LoadingState rows={4} label="Calculating monthly statement..." />
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0]">
                        <p className="text-[11px] font-medium text-[#525866]">Opening Balance</p>
                        <p className="mt-1 font-mono text-base font-bold text-[#0D0F12] tabular-nums">
                          {formatKoboAsNaira(statement.openingBalanceKobo)}
                        </p>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0]">
                        <p className="text-[11px] font-medium text-[#525866]">Settled Earnings</p>
                        <p className="mt-1 font-mono text-base font-bold text-[#065F46] tabular-nums">
                          +{formatKoboAsNaira(statement.earningsKobo)}
                        </p>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[#0D0F12] text-white">
                        <p className="text-[11px] font-medium text-[#D1D5DB]">Closing Available</p>
                        <p className="mt-1 font-mono text-base font-bold text-[#FDE047] tabular-nums">
                          {formatKoboAsNaira(statement.closingBalanceKobo)}
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-[#E5E5E0] text-sm">
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Statement Period</span>
                        <span className="font-semibold text-[#0D0F12]">
                          {statement.monthLabel} ({statement.transactionCount} posted ledger entries)
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Customer Payments Collected</span>
                        <span className="font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(statement.customerPaymentsKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Supplier Product Costs</span>
                        <span className="font-mono tabular-nums text-[#525866]">
                          {formatKoboAsNaira(statement.productCostsKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Platform Fees</span>
                        <span className="font-mono tabular-nums text-[#525866]">
                          {formatKoboAsNaira(statement.platformFeesKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Payment Processing Fees</span>
                        <span className="font-mono tabular-nums text-[#525866]">
                          {formatKoboAsNaira(statement.paymentFeesKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Refunds Reversed</span>
                        <span className="font-mono tabular-nums text-[#DC2626]">
                          -{formatKoboAsNaira(statement.refundsKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Withdrawals Reserved / Completed (Net)</span>
                        <span className="font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(statement.withdrawalsKobo)}
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#525866]">Admin Adjustments (Net)</span>
                        <span className="font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(statement.adjustmentsKobo)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Product Earnings Breakdown */}
          <Card>
            <CardHeader
              title="Product Earnings Breakdown"
              description="Completed sandbox earnings aggregated by catalog product"
            />
            <CardBody>
              {productBreakdown.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="w-5 h-5" />}
                  title="No completed product earnings yet"
                  description="Complete a paid sandbox customer order to see SKU-level gross sales, supply cost, fees, and settled net reseller earnings."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 pr-4 text-right">Units</th>
                        <th className="py-2.5 pr-4 text-right">Gross Sales</th>
                        <th className="py-2.5 pr-4 text-right">Supply Cost</th>
                        <th className="py-2.5 pr-4 text-right">Fees</th>
                        <th className="py-2.5 text-right">Net Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0] text-sm">
                      {productBreakdown.map((item) => (
                        <tr key={item.productId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4 font-medium text-[#0D0F12]">{item.productName}</td>
                          <td className="py-3 pr-4 text-xs text-[#525866]">{item.category}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums">
                            {item.completedUnits}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#0D0F12]">
                            {formatKoboAsNaira(item.grossSalesKobo)}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#525866]">
                            {formatKoboAsNaira(item.supplyCostKobo)}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#525866]">
                            {formatKoboAsNaira(item.feesKobo)}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums font-bold text-[#065F46]">
                            {formatKoboAsNaira(item.netEarningsKobo)}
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
  );
}
