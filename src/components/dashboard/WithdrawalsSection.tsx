import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Landmark, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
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
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import type { ResellerWalletSummaryKobo } from '../../lib/ledger';
import { formatKoboAsNaira } from '../../lib/payments';
import {
  computeWithdrawalBreakdownKobo,
  type BankAccountRecord,
  type BankDirectoryEntry,
  type WithdrawalPolicy,
  type WithdrawalRecord,
} from '../../lib/withdrawals';

interface WithdrawalsOverviewResponse {
  sandboxMode: boolean;
  livePayoutExecuted: false;
  sandboxNotice: string;
  policy: WithdrawalPolicy;
  banks: BankDirectoryEntry[];
  wallet: ResellerWalletSummaryKobo;
  hasWithdrawalPin: boolean;
  pinLockedUntil: string | null;
  bankAccounts: BankAccountRecord[];
  withdrawals: WithdrawalRecord[];
}

export function WithdrawalsSection() {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<WithdrawalsOverviewResponse | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );
  const [busyAction, setBusyAction] = useState(false);

  // Add Bank Account form
  const [bankCode, setBankCode] = useState('058');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');

  // Withdrawal PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');

  // Request Withdrawal form
  const [amountNaira, setAmountNaira] = useState('5000');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [withdrawPin, setWithdrawPin] = useState('');
  const [idempotencySeed, setIdempotencySeed] = useState(() => `wd-ui-${Date.now()}`);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<WithdrawalsOverviewResponse>('/api/v1/withdrawals/overview', {
        idToken: token,
      });
      setData(res);
      if (res.bankAccounts.length > 0) {
        const def = res.bankAccounts.find((b) => b.isDefault) ?? res.bankAccounts[0];
        setSelectedBankId((prev) => prev || def.accountId);
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load withdrawal workspace.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleAddBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{ bankAccount: BankAccountRecord }>(
        '/api/v1/withdrawals/bank-accounts',
        {
          method: 'POST',
          idToken: token,
          body: {
            bankCode,
            accountNumber: accountNumber.trim(),
            accountHolderName: accountHolderName.trim(),
            setAsDefault: true,
          },
        },
      );
      setAccountNumber('');
      setAccountHolderName('');
      setSelectedBankId(res.bankAccount.accountId);
      setFeedback({
        tone: 'success',
        text: `Saved ${res.bankAccount.bankName} (${res.bankAccount.maskedAccountNumber}) as sandbox payout destination.`,
      });
      await loadOverview();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to save bank account.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSetDefaultBank = async (accountId: string) => {
    setBusyAction(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest(`/api/v1/withdrawals/bank-accounts/${accountId}/default`, {
        method: 'PATCH',
        idToken: token,
      });
      setSelectedBankId(accountId);
      setFeedback({ tone: 'success', text: 'Default sandbox payout bank updated.' });
      await loadOverview();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update default bank account.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest('/api/v1/withdrawals/security/pin', {
        method: 'POST',
        idToken: token,
        body: {
          pin: newPin.trim(),
          ...(data?.hasWithdrawalPin ? { currentPin: currentPin.trim() } : {}),
        },
      });
      setCurrentPin('');
      setNewPin('');
      setFeedback({
        tone: 'success',
        text: 'Withdrawal security PIN hashed and stored server-side.',
      });
      await loadOverview();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update withdrawal PIN.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedNaira = Number(amountNaira);
    if (!Number.isFinite(parsedNaira) || parsedNaira <= 0) {
      setFeedback({ tone: 'error', text: 'Enter a valid Naira withdrawal amount.' });
      return;
    }
    const grossAmountKobo = Math.round(parsedNaira * 100);
    setBusyAction(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{
        withdrawal: WithdrawalRecord;
        sandboxNotice: string;
      }>('/api/v1/withdrawals/request', {
        method: 'POST',
        idToken: token,
        body: {
          amountKobo: grossAmountKobo,
          bankAccountId: selectedBankId || undefined,
          pin: withdrawPin.trim(),
          idempotencyKey: idempotencySeed,
        },
      });
      setWithdrawPin('');
      setIdempotencySeed(`wd-ui-${Date.now()}`);
      setFeedback({
        tone: 'success',
        text: `${res.withdrawal.withdrawalId} queued (${res.sandboxNotice}). Available ledger funds reserved.`,
      });
      await loadOverview();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Withdrawal request failed.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleCancelWithdrawal = async (withdrawalId: string) => {
    setBusyAction(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest(`/api/v1/withdrawals/${withdrawalId}/cancel`, {
        method: 'POST',
        idToken: token,
      });
      setFeedback({
        tone: 'info',
        text: `Cancelled ${withdrawalId} and released reserved funds back to Available Balance.`,
      });
      await loadOverview();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel withdrawal.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const previewKobo = Math.max(0, Math.round((Number(amountNaira) || 0) * 100));
  const previewBreakdown = data
    ? computeWithdrawalBreakdownKobo(previewKobo, data.policy)
    : { grossAmountKobo: 0, feeKobo: 5000, netPayoutKobo: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M7 Payout Infrastructure (Sandbox Only)"
        title="Withdrawals &amp; Payout Accounts"
        description="Configure your masked sandbox Nigerian payout bank, withdrawal security PIN, and submit ledger-backed withdrawal requests."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadOverview()}
          >
            Refresh
          </Button>
        }
      />

      <Alert tone="warning" title="SANDBOX MODE — NO REAL BANK TRANSFER EXECUTED">
        Withdrawals deduct from your settled Available Balance and move through admin approval workflows inside this sandbox ledger. No live NIBSS/Paystack bank payout or real money transfer is executed.
      </Alert>

      {feedback && (
        <Alert tone={feedback.tone} title="Withdrawal Update">
          {feedback.text}
        </Alert>
      )}

      {loading && !data ? (
        <LoadingState rows={4} label="Loading sandbox payout settings..." />
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card tone="dark" padding="md">
              <span className="text-xs font-semibold text-[#D1D5DB]">Available for Withdrawal</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                {formatKoboAsNaira(data.wallet.availableBalanceKobo)}
              </p>
              <p className="mt-1 text-xs text-[#D1D5DB]">
                Pending earnings ({formatKoboAsNaira(data.wallet.pendingEarningsKobo)}) excluded
              </p>
            </Card>
            <Card padding="md">
              <span className="text-xs font-semibold text-[#525866]">Reserved in Active Requests</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(data.wallet.reservedForWithdrawalKobo)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">Held until approved or released</p>
            </Card>
            <Card padding="md">
              <span className="text-xs font-semibold text-[#525866]">Completed Sandbox Payouts</span>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {formatKoboAsNaira(data.wallet.totalWithdrawalsKobo)}
              </p>
              <p className="mt-1 text-xs text-[#525866]">No live bank transfer executed</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Request Sandbox Withdrawal */}
            <Card className="lg:col-span-6">
              <CardHeader
                title="Request Sandbox Withdrawal"
                description={data.policy.feeDisclosure}
                action={<Badge tone="yellow">Sandbox Only</Badge>}
              />
              <CardBody>
                <form onSubmit={(e) => void handleRequestWithdrawal(e)} className="space-y-4">
                  <div className="p-3 rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] text-xs text-[#525866] space-y-1">
                    <p className="font-semibold text-[#0D0F12]">Withdrawal Eligibility Rules</p>
                    <p>
                      • Minimum: <span className="font-mono font-semibold text-[#0D0F12]">{formatKoboAsNaira(data.policy.minimumAmountKobo)}</span> · Daily limit:{' '}
                      <span className="font-mono font-semibold text-[#0D0F12]">{formatKoboAsNaira(data.policy.dailyLimitKobo)}</span>
                    </p>
                    <p>• Maximum 1 active pending request at a time · Email &amp; PIN verification required.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0D0F12] mb-1.5">
                      Payout Destination (Masked)
                    </label>
                    {data.bankAccounts.length === 0 ? (
                      <p className="text-xs text-[#DC2626]">
                        Add a Nigerian sandbox payout bank account on the right first.
                      </p>
                    ) : (
                      <select
                        value={selectedBankId}
                        onChange={(e) => setSelectedBankId(e.target.value)}
                        className="w-full h-10 rounded-[10px] border border-[#E5E5E0] bg-white px-3 text-sm text-[#0D0F12] focus-visible:outline-2 focus-visible:outline-[#0D0F12]"
                      >
                        {data.bankAccounts.map((ba) => (
                          <option key={ba.accountId} value={ba.accountId}>
                            {ba.bankName} · {ba.maskedAccountNumber} ({ba.accountHolderName})
                            {ba.isDefault ? ' — Default' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <Input
                    label="Withdrawal Amount (₦)"
                    type="number"
                    min={data.policy.minimumAmountKobo / 100}
                    step="100"
                    value={amountNaira}
                    onChange={(e) => setAmountNaira(e.target.value)}
                  />

                  <div className="p-3 rounded-[10px] border border-[#E5E5E0] text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#525866]">Gross Reservation</span>
                      <span className="font-mono text-[#0D0F12] tabular-nums">
                        {formatKoboAsNaira(previewBreakdown.grossAmountKobo)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#525866]">Sandbox Fee</span>
                      <span className="font-mono text-[#525866] tabular-nums">
                        -{formatKoboAsNaira(previewBreakdown.feeKobo)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#E5E5E0] font-bold">
                      <span className="text-[#0D0F12]">Net Sandbox Payout</span>
                      <span className="font-mono text-[#065F46] tabular-nums">
                        {formatKoboAsNaira(Math.max(0, previewBreakdown.netPayoutKobo))}
                      </span>
                    </div>
                  </div>

                  <Input
                    label="Withdrawal Security PIN (4–6 digits)"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter your configured PIN"
                    value={withdrawPin}
                    onChange={(e) => setWithdrawPin(e.target.value)}
                    leftAdornment={<Lock className="w-3.5 h-3.5" />}
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isLoading={busyAction}
                    disabled={data.bankAccounts.length === 0 || !data.hasWithdrawalPin}
                  >
                    Submit Sandbox Withdrawal Request
                  </Button>
                </form>
              </CardBody>
            </Card>

            {/* Bank Account + PIN Setup */}
            <div className="lg:col-span-6 space-y-6">
              <Card>
                <CardHeader
                  title="Payout Bank Accounts (Masked)"
                  description="Raw NUBAN digits are never returned after saving"
                  action={<Landmark className="w-4 h-4 text-[#0D0F12]" />}
                />
                <CardBody className="space-y-4">
                  {data.bankAccounts.length > 0 && (
                    <div className="divide-y divide-[#E5E5E0] border border-[#E5E5E0] rounded-[12px] overflow-hidden">
                      {data.bankAccounts.map((ba) => (
                        <div key={ba.accountId} className="p-3 bg-white flex items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-[#0D0F12]">{ba.bankName}</span>
                              {ba.isDefault && <Badge tone="emerald">Default</Badge>}
                              <Badge tone={ba.verificationStatus === 'paystack_test_resolved' ? 'emerald' : 'neutral'}>
                                {ba.verificationStatus === 'paystack_test_resolved'
                                  ? 'Paystack Resolved'
                                  : 'Sandbox Unverified'}
                              </Badge>
                            </div>
                            <p className="text-xs font-mono text-[#0D0F12]">
                              {ba.maskedAccountNumber} · {ba.accountHolderName}
                            </p>
                            <p className="text-[11px] text-[#525866]">{ba.verificationNote}</p>
                          </div>
                          {!ba.isDefault && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyAction}
                              onClick={() => void handleSetDefaultBank(ba.accountId)}
                            >
                              Set Default
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={(e) => void handleAddBankAccount(e)} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-[#0D0F12] mb-1.5">
                        Nigerian Bank
                      </label>
                      <select
                        value={bankCode}
                        onChange={(e) => setBankCode(e.target.value)}
                        className="w-full h-10 rounded-[10px] border border-[#E5E5E0] bg-white px-3 text-sm text-[#0D0F12]"
                      >
                        {data.banks.map((bank) => (
                          <option key={bank.bankCode} value={bank.bankCode}>
                            {bank.bankName} ({bank.bankCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="10-Digit NUBAN Account"
                        maxLength={10}
                        inputMode="numeric"
                        placeholder="0123456789"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                      />
                      <Input
                        label="Account Holder Name"
                        placeholder="Legal business or owner name"
                        value={accountHolderName}
                        onChange={(e) => setAccountHolderName(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="outline" size="sm" isLoading={busyAction}>
                      Save Sandbox Bank Account
                    </Button>
                  </form>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Withdrawal Security PIN"
                  description="Hashed server-side using scrypt + per-account salt (never stored in plaintext)"
                  action={
                    data.hasWithdrawalPin ? (
                      <Badge tone="emerald">
                        <CheckCircle2 className="w-3 h-3 mr-1 inline" /> Configured
                      </Badge>
                    ) : (
                      <Badge tone="red">
                        <ShieldAlert className="w-3 h-3 mr-1 inline" /> Required
                      </Badge>
                    )
                  }
                />
                <CardBody>
                  <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3">
                    {data.hasWithdrawalPin && (
                      <Input
                        label="Current Withdrawal PIN"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value)}
                      />
                    )}
                    <Input
                      label={data.hasWithdrawalPin ? 'New Withdrawal PIN (4–6 digits)' : 'Set Withdrawal PIN (4–6 digits)'}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="e.g. 482910"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      leftAdornment={<KeyRound className="w-3.5 h-3.5" />}
                    />
                    <Button type="submit" variant="highlight" size="sm" isLoading={busyAction}>
                      {data.hasWithdrawalPin ? 'Rotate Withdrawal PIN' : 'Save Withdrawal PIN'}
                    </Button>
                  </form>
                </CardBody>
              </Card>
            </div>
          </div>

          {/* Withdrawal History */}
          <Card>
            <CardHeader
              title="Sandbox Withdrawal History"
              description="All withdrawal requests show gross amount, sandbox fee, net payout, review status, and ledger references."
            />
            <CardBody>
              {data.withdrawals.length === 0 ? (
                <EmptyState
                  icon={<Landmark className="w-5 h-5" />}
                  title="No sandbox withdrawals requested yet"
                  description="Once you have settled Available Balance of at least ₦5,000, add a payout bank account and PIN to submit a sandbox withdrawal request."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                        <th className="py-2.5 pr-4">Reference</th>
                        <th className="py-2.5 pr-4">Destination</th>
                        <th className="py-2.5 pr-4 text-right">Gross / Fee / Net</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Notes</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0] text-sm">
                      {data.withdrawals.map((wd) => (
                        <tr key={wd.withdrawalId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12] whitespace-nowrap">
                            <p>{wd.withdrawalId}</p>
                            <p className="text-[11px] text-[#525866]">{wd.requestedAt?.slice(0, 10)}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs">
                            <p className="font-semibold text-[#0D0F12]">{wd.bankName}</p>
                            <p className="font-mono text-[#525866]">{wd.maskedAccountNumber}</p>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <p className="font-bold text-[#0D0F12]">{formatKoboAsNaira(wd.grossAmountKobo)}</p>
                            <p className="text-[#525866]">
                              Fee {formatKoboAsNaira(wd.feeKobo)} · Net {formatKoboAsNaira(wd.netPayoutKobo)}
                            </p>
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <Badge
                              tone={
                                wd.status === 'completed'
                                  ? 'emerald'
                                  : wd.status === 'rejected' || wd.status === 'failed'
                                    ? 'red'
                                    : wd.status === 'cancelled'
                                      ? 'neutral'
                                      : 'yellow'
                              }
                            >
                              {wd.status}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#525866]">
                            {wd.rejectionReason || wd.adminNote}
                          </td>
                          <td className="py-3 text-right">
                            {(wd.status === 'requested' || wd.status === 'pending_review') && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyAction}
                                onClick={() => void handleCancelWithdrawal(wd.withdrawalId)}
                              >
                                Cancel
                              </Button>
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
        </>
      ) : null}
    </div>
  );
}
