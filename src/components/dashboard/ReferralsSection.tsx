import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Gift, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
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
import {
  DEFAULT_REFERRAL_CONFIG,
  type ReferralConfigRecord,
  type ReferralRecord,
} from '../../lib/marketing';
import { formatKoboAsNaira } from '../../lib/payments';

interface ReferralCodeRow {
  code: string;
  resellerId: string;
  referrerUid: string;
  referrerEmail: string;
  active: boolean;
}

interface ReferralsOverviewResponse {
  config: ReferralConfigRecord;
  referrals: ReferralRecord[];
  codes: ReferralCodeRow[];
}

export function ReferralsSection() {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [issuingCode, setIssuingCode] = useState(false);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [codes, setCodes] = useState<ReferralCodeRow[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );

  // Config state
  const [enabled, setEnabled] = useState(DEFAULT_REFERRAL_CONFIG.enabled);
  const [rewardType, setRewardType] = useState<ReferralConfigRecord['rewardType']>(
    DEFAULT_REFERRAL_CONFIG.rewardType,
  );
  const [rewardNairaOrPercent, setRewardNairaOrPercent] = useState('500');
  const [maxRewardNaira, setMaxRewardNaira] = useState('1500');
  const [minOrderNaira, setMinOrderNaira] = useState('2000');
  const [prefix, setPrefix] = useState('HHREF');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<ReferralsOverviewResponse>('/api/v1/referrals/overview', {
        idToken: token,
      });
      setReferrals(res.referrals);
      setCodes(res.codes);
      setEnabled(res.config.enabled);
      setRewardType(res.config.rewardType);
      setRewardNairaOrPercent(
        res.config.rewardType === 'fixed_kobo'
          ? String(Math.round(res.config.rewardValue / 100))
          : String(Number((res.config.rewardValue / 100).toFixed(2))),
      );
      setMaxRewardNaira(String(Math.round(res.config.maxRewardPerOrderKobo / 100)));
      setMinOrderNaira(String(Math.round(res.config.minimumOrderAmountKobo / 100)));
      setPrefix(res.config.referralCodePrefix || 'HHREF');
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load referral programme.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const rewardValue =
        rewardType === 'fixed_kobo'
          ? Math.round((Number(rewardNairaOrPercent) || 0) * 100)
          : Math.round((Number(rewardNairaOrPercent) || 0) * 100); // 10% -> 1000 bps

      await apiRequest('/api/v1/referrals/config', {
        method: 'PUT',
        idToken: token,
        body: {
          enabled,
          rewardType,
          rewardValue: Math.max(100, rewardValue),
          maxRewardPerOrderKobo: Math.max(100, Math.round((Number(maxRewardNaira) || 0) * 100)),
          minimumOrderAmountKobo: Math.max(0, Math.round((Number(minOrderNaira) || 0) * 100)),
          referralCodePrefix: prefix.trim().toUpperCase() || 'HHREF',
        },
      });
      setFeedback({
        tone: 'success',
        text: `Referral programme settings saved (${enabled ? 'Active' : 'Paused'}).`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to save referral settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCode = async () => {
    setIssuingCode(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<{ referralCode: ReferralCodeRow }>('/api/v1/referrals/codes', {
        method: 'POST',
        idToken: token,
        body: {},
      });
      setFeedback({
        tone: 'success',
        text: `Issued new store referral code: ${res.referralCode.code}`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Enable referral programme before generating codes.',
      });
    } finally {
      setIssuingCode(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
    } catch {
      setFeedback({ tone: 'info', text: `Referral Code: ${code}` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M8 Store Referral Programme (Anti-Abuse Protected)"
        title="Referral Programme & Reward Controls"
        description="Configure capped customer referral rewards, issue referral codes, and monitor reward qualification or automatic refund reversals."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadData()}
          >
            Refresh
          </Button>
        }
      />

      <Alert tone="info" title="Built-In Anti-Abuse & Earnings Guardrails:">
        Rewards automatically cap at 50% of actual net reseller order earnings, self-referrals (matching UID or email) are blocked, duplicate claims per buyer are rejected, and refunded orders automatically reverse referral awards.
      </Alert>

      {feedback && (
        <Alert tone={feedback.tone} title="Referral Update">
          {feedback.text}
        </Alert>
      )}

      {loading ? (
        <LoadingState rows={4} label="Loading referral programme..." />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Programme Configuration"
                description="Control reward caps, minimum order threshold, and code prefix."
                action={<Badge tone={enabled ? 'emerald' : 'neutral'}>{enabled ? 'Enabled' : 'Disabled'}</Badge>}
              />
              <CardBody>
                <form onSubmit={(e) => void handleSaveConfig(e)} className="space-y-4">
                  <label className="flex items-center gap-2.5 text-sm font-medium text-[#0D0F12] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => setEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#0D0F12]"
                    />
                    <span>Enable Store Referral Programme</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ref-reward-type" className="block text-sm font-medium text-[#0D0F12] mb-1.5">
                        Reward Formula
                      </label>
                      <select
                        id="ref-reward-type"
                        value={rewardType}
                        onChange={(e) => setRewardType(e.target.value as ReferralConfigRecord['rewardType'])}
                        className="w-full h-10 px-3 rounded-[10px] border border-[#E5E5E0] bg-white text-sm text-[#0D0F12]"
                      >
                        <option value="fixed_kobo">Fixed Naira Amount (₦)</option>
                        <option value="percentage_bps">% of Order Earnings</option>
                      </select>
                    </div>

                    <Input
                      label={rewardType === 'fixed_kobo' ? 'Fixed Reward (₦)' : 'Percentage of Earnings (%)'}
                      type="number"
                      min="1"
                      step={rewardType === 'fixed_kobo' ? '50' : '1'}
                      value={rewardNairaOrPercent}
                      onChange={(e) => setRewardNairaOrPercent(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      label="Max Reward Cap (₦)"
                      type="number"
                      min="50"
                      step="50"
                      value={maxRewardNaira}
                      onChange={(e) => setMaxRewardNaira(e.target.value)}
                    />
                    <Input
                      label="Minimum Order (₦)"
                      type="number"
                      min="0"
                      step="100"
                      value={minOrderNaira}
                      onChange={(e) => setMinOrderNaira(e.target.value)}
                    />
                    <Input
                      label="Code Prefix"
                      value={prefix}
                      maxLength={10}
                      onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={saving}
                    leftIcon={<Gift className="w-4 h-4" />}
                  >
                    Save Referral Configuration
                  </Button>
                </form>
              </CardBody>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader
                title="Issued Referral Codes"
                description="Share with partners or loyal buyers (blocked for self-checkout)."
                action={
                  <Button
                    size="sm"
                    variant="highlight"
                    isLoading={issuingCode}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => void handleGenerateCode()}
                  >
                    Issue Code
                  </Button>
                }
              />
              <CardBody>
                {codes.length === 0 ? (
                  <EmptyState
                    icon={<Gift className="w-5 h-5" />}
                    title="No referral codes issued yet"
                    description="Enable the referral programme on the left, save, then click Issue Code."
                  />
                ) : (
                  <div className="divide-y divide-[#E5E5E0]">
                    {codes.map((c) => (
                      <div key={c.code} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-bold text-[#0D0F12]">{c.code}</p>
                          <p className="text-[11px] text-[#525866]">{c.referrerEmail}</p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={copiedCode === c.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          onClick={() => void handleCopyCode(c.code)}
                        >
                          {copiedCode === c.code ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Referral Attribution & Reward History"
              description="Qualified awards require completed paid orders and reverse automatically on refunds or admin abuse flags."
              action={<Badge tone="neutral">{referrals.length} Records</Badge>}
            />
            <CardBody>
              {referrals.length === 0 ? (
                <EmptyState
                  icon={<ShieldAlert className="w-5 h-5" />}
                  title="No referral attributions recorded yet"
                  description="When a different buyer redeems a valid referral code at checkout and the order completes, the capped reward appears here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                        <th className="py-2.5 pr-4">Code / Order</th>
                        <th className="py-2.5 pr-4">Referrer</th>
                        <th className="py-2.5 pr-4">Buyer</th>
                        <th className="py-2.5 pr-4 text-right">Capped Reward</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0] text-sm">
                      {referrals.map((ref) => (
                        <tr key={ref.referralId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4 font-mono text-xs">
                            <p className="font-bold text-[#0D0F12]">{ref.referralCode}</p>
                            <p className="text-[#525866]">{ref.orderId}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#525866]">{ref.referrerEmail}</td>
                          <td className="py-3 pr-4 text-xs text-[#525866]">{ref.referredCustomerEmail}</td>
                          <td className="py-3 pr-4 text-right font-mono font-bold text-xs tabular-nums text-[#0D0F12]">
                            {formatKoboAsNaira(ref.rewardAmountKobo)}
                          </td>
                          <td className="py-3">
                            <Badge
                              tone={
                                ref.status === 'qualified'
                                  ? 'emerald'
                                  : ref.status === 'rejected_abuse' || ref.status === 'reversed_refund'
                                    ? 'red'
                                    : 'yellow'
                              }
                            >
                              {ref.status}
                            </Badge>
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
