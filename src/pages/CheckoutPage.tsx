import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  History,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Logo } from '../design-system';
import {
  BILLING_PERIOD_OPTIONS,
  PLAN_DEFINITIONS,
  type BillingPeriod,
  type PlanId,
} from '../data/pricing';
import { useAuth } from '../lib/AuthContext';
import { apiRequest } from '../lib/firebase';
import {
  formatKoboAsNaira,
  getPlanPricingKobo,
  PAYMENT_PROVIDER_COMPARISON,
  type IntroPromoEligibilitySummary,
  type PaymentChannel,
  type PaymentStatus,
  type SubscriptionEntitlements,
  type SubscriptionRecord,
} from '../lib/payments';
import { Link, useRouter } from '../lib/RouterContext';

interface PaymentRecordDto {
  reference: string;
  planId: PlanId;
  billingPeriod: BillingPeriod;
  channel: PaymentChannel;
  provider: 'paystack';
  environment: 'sandbox';
  amountKobo: number;
  originalAmountKobo?: number;
  discountAmountKobo?: number;
  renewalAmountKobo?: number;
  introPromoApplied?: boolean;
  introPromoCode?: string;
  currency: 'NGN';
  status: PaymentStatus;
  expiresAt: string;
  verifiedAt?: string;
  createdAt?: string;
}

interface PaymentInstructionsDto {
  provider: 'paystack';
  mode: 'sandbox';
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  authorizationUrl?: string;
  accessCode?: string;
  reference: string;
  expiresAt: string;
  amountKobo: number;
  notice: string;
}

function formatCountdown(expiresAtIso: string, nowMs: number): string {
  const target = Date.parse(expiresAtIso);
  if (!Number.isFinite(target)) return '30:00';
  const remainingSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getStatusBadgeTone(status: PaymentStatus): 'emerald' | 'yellow' | 'red' | 'neutral' {
  if (status === 'successful') return 'emerald';
  if (status === 'pending') return 'yellow';
  if (status === 'failed' || status === 'expired') return 'red';
  return 'neutral';
}

export function CheckoutPage() {
  const { search, navigate } = useRouter();
  const { storeDraft, getIdToken, subscription, subscriptionEntitlements, refreshSession } = useAuth();

  const initialQuery = useMemo(() => {
    const params = new URLSearchParams(search);
    const planParam = params.get('plan');
    const billingParam = params.get('billing');
    const plan: PlanId =
      planParam === 'pro' || planParam === 'starter'
        ? planParam
        : storeDraft?.intendedPlanId ?? 'starter';
    const billing: BillingPeriod =
      billingParam === 'quarterly' || billingParam === 'yearly' || billingParam === 'monthly'
        ? billingParam
        : storeDraft?.intendedBillingPeriod ?? 'monthly';
    return { plan, billing };
  }, [search, storeDraft?.intendedBillingPeriod, storeDraft?.intendedPlanId]);

  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialQuery.plan);
  const [selectedBilling, setSelectedBilling] = useState<BillingPeriod>(initialQuery.billing);
  const [channel, setChannel] = useState<PaymentChannel>('bank_transfer');
  const [idempotencySeed, setIdempotencySeed] = useState<string>(
    () => `ck_${Date.now().toString(36)}`,
  );

  const [activePayment, setActivePayment] = useState<PaymentRecordDto | null>(null);
  const [instructions, setInstructions] = useState<PaymentInstructionsDto | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentRecordDto[]>([]);
  const [currentSub, setCurrentSub] = useState<SubscriptionRecord | null>(subscription);
  const [currentEntitlements, setCurrentEntitlements] = useState<SubscriptionEntitlements | null>(
    subscriptionEntitlements,
  );
  const [introPromo, setIntroPromo] = useState<IntroPromoEligibilitySummary | null>(null);

  const [initiating, setInitiating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showProviderComparison, setShowProviderComparison] = useState(false);

  const isIntroPromoEligible = introPromo?.eligible === true;
  const pricing = useMemo(
    () =>
      getPlanPricingKobo(selectedPlan, selectedBilling, {
        introPromoEligible: isIntroPromoEligible,
      }),
    [selectedPlan, selectedBilling, isIntroPromoEligible],
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadSubscriptionAndHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [subRes, histRes] = await Promise.all([
        apiRequest<{
          subscription: SubscriptionRecord | null;
          entitlements: SubscriptionEntitlements;
          introPromo?: IntroPromoEligibilitySummary;
        }>('/api/v1/subscriptions/me', { idToken: token }),
        apiRequest<{ payments: PaymentRecordDto[] }>('/api/v1/payments/history', {
          idToken: token,
        }),
      ]);
      setCurrentSub(subRes.subscription);
      setCurrentEntitlements(subRes.entitlements);
      if (subRes.introPromo) {
        setIntroPromo(subRes.introPromo);
      }
      setPaymentHistory(histRes.payments);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load subscription billing records.',
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadSubscriptionAndHistory();
  }, [loadSubscriptionAndHistory]);

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(label);
      window.setTimeout(() => setCopiedText(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleInitiatePayment = async () => {
    setInitiating(true);
    setErrorMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Your session has expired. Sign in again.');
      const res = await apiRequest<{
        payment: PaymentRecordDto;
        instructions: PaymentInstructionsDto;
        introPromo?: IntroPromoEligibilitySummary;
      }>('/api/v1/payments/initiate', {
        method: 'POST',
        idToken: token,
        body: {
          planId: selectedPlan,
          billingPeriod: selectedBilling,
          channel,
          idempotencyKey: `${idempotencySeed}_${selectedPlan}_${selectedBilling}_${channel}`,
        },
      });
      setActivePayment(res.payment);
      setInstructions(res.instructions);
      if (res.introPromo) {
        setIntroPromo(res.introPromo);
      }
      await loadSubscriptionAndHistory();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to initiate sandbox subscription payment.',
      );
    } finally {
      setInitiating(false);
    }
  };

  const handleVerifyPayment = async (outcome: 'success' | 'failed' | 'expired') => {
    if (!activePayment) return;
    setVerifying(true);
    setErrorMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Your session has expired. Sign in again.');
      const res = await apiRequest<{
        payment: PaymentRecordDto;
        subscription: SubscriptionRecord | null;
        entitlements: SubscriptionEntitlements;
        introPromo?: IntroPromoEligibilitySummary;
      }>('/api/v1/payments/verify', {
        method: 'POST',
        idToken: token,
        body: {
          reference: activePayment.reference,
          simulatedOutcome: outcome,
        },
      });
      setActivePayment(res.payment);
      setCurrentSub(res.subscription);
      setCurrentEntitlements(res.entitlements);
      if (res.introPromo) {
        setIntroPromo(res.introPromo);
      }
      setIdempotencySeed(`ck_${Date.now().toString(36)}`);
      await Promise.all([loadSubscriptionAndHistory(), refreshSession(false)]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to verify sandbox transaction.',
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleCancelRenewal = async () => {
    setCancelling(true);
    setErrorMessage(null);
    setCancelFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Your session has expired. Sign in again.');
      const res = await apiRequest<{
        idempotent: boolean;
        alreadyCancelled: boolean;
        refundIssued: boolean;
        subscription: SubscriptionRecord | null;
        entitlements: SubscriptionEntitlements;
        message: string;
      }>('/api/v1/subscriptions/cancel', {
        method: 'POST',
        idToken: token,
        body: { reason: 'User requested renewal cancellation from checkout' },
      });
      setCurrentSub(res.subscription);
      setCurrentEntitlements(res.entitlements);
      setConfirmCancelOpen(false);
      setCancelFeedback(res.message);
      await Promise.all([loadSubscriptionAndHistory(), refreshSession(false)]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to cancel subscription renewal right now.',
      );
    } finally {
      setCancelling(false);
    }
  };

  const activeCountdown = instructions?.expiresAt
    ? formatCountdown(instructions.expiresAt, nowMs)
    : '30:00';

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E5E5E0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" aria-label="Return to Dashboard">
              <Logo />
            </Link>
            <Badge tone="yellow">Sandbox Payment Mode</Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/dashboard')}
          >
            Return to Dashboard
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Sandbox Safety Notice */}
        <Alert tone="warning" title="SANDBOX TEST MODE ONLY — NO REAL FUNDS CHARGED">
          This checkout uses Paystack Sandbox verification flow and server-side HMAC verification in integer kobo. No live bank charge, real virtual account settlement, or recurring billing is executed.
        </Alert>

        {errorMessage && (
          <Alert tone="error" title="Checkout Error">
            {errorMessage}
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Plan, Billing & Payment Method */}
          <div className="lg:col-span-7 space-y-6">
            <Card elevated>
              <CardHeader
                title="1. Select Subscription Plan & Duration"
                description="Official HUSTLE HUB subscription pricing with zero hidden fees."
                action={<Badge tone="neutral">NGN Checkout</Badge>}
              />
              <CardBody className="space-y-5">
                {/* Intro Promo Status Notice */}
                {introPromo && (
                  <Alert
                    tone={
                      introPromo.eligible && selectedBilling === 'monthly'
                        ? 'success'
                        : 'info'
                    }
                    title={
                      introPromo.eligible && selectedBilling === 'monthly'
                        ? '15% First-Month Intro Offer Applied Automatically'
                        : introPromo.eligible
                          ? '15% First-Month Offer Available on Monthly Billing'
                          : 'Standard Subscription Pricing Applies'
                    }
                  >
                    {selectedBilling === 'monthly'
                      ? introPromo.reason
                      : 'Quarterly (Save 10%) and Yearly (2 Months Free) savings are shown below. The 15% introductory offer applies strictly to the first monthly billing cycle.'}
                  </Alert>
                )}

                {/* Plan Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['starter', 'pro'] as const).map((planId) => {
                    const def = PLAN_DEFINITIONS[planId];
                    const planPricing = getPlanPricingKobo(planId, selectedBilling, {
                      introPromoEligible: isIntroPromoEligible,
                    });
                    const isSelected = selectedPlan === planId;
                    return (
                      <button
                        key={planId}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedPlan(planId);
                          setActivePayment(null);
                          setInstructions(null);
                        }}
                        className={`p-4 rounded-[16px] border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0D0F12] bg-[#FEFCE8]/60 ring-1 ring-[#0D0F12]'
                            : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading text-base font-bold text-[#0D0F12]">
                            {def.name}
                          </span>
                          <Badge tone={planId === 'pro' ? 'yellow' : 'neutral'}>
                            {planId === 'pro' ? '8 Categories' : '2 Core Categories'}
                          </Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap items-baseline gap-2">
                          <p className="font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(planPricing.amountKobo)}
                          </p>
                          {planPricing.introPromoApplied && (
                            <span className="text-xs text-[#525866] line-through tabular-nums">
                              {formatKoboAsNaira(planPricing.originalAmountKobo)}
                            </span>
                          )}
                        </div>
                        {planPricing.introPromoApplied ? (
                          <p className="text-xs font-semibold text-[#065F46] mt-0.5">
                            1st month (-15%) · Renews at {formatKoboAsNaira(planPricing.renewalAmountKobo)}/mo
                          </p>
                        ) : (
                          <p className="text-xs text-[#525866] mt-0.5">
                            {planPricing.durationLabel} · {planId === 'pro' ? 'Full catalog + Smart Profit Engine' : 'Virtual numbers + Airtime & Data'}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Billing Period */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0D0F12]">Billing Period</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {BILLING_PERIOD_OPTIONS.map((opt) => {
                      const active = selectedBilling === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedBilling(opt.id);
                            setActivePayment(null);
                            setInstructions(null);
                          }}
                          className={`p-3 rounded-[12px] border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0D0F12] bg-[#0D0F12] text-white'
                              : 'border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <p className="text-xs font-bold">{opt.shortLabel}</p>
                          <p
                            className={`text-[11px] mt-0.5 font-semibold ${
                              active ? 'text-[#FDE047]' : 'text-[#065F46]'
                            }`}
                          >
                            {opt.badgeText ?? 'Standard monthly'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Method */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0D0F12]">
                    Choose Payment Channel (Paystack Sandbox)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      aria-pressed={channel === 'bank_transfer'}
                      onClick={() => setChannel('bank_transfer')}
                      className={`p-3.5 rounded-[14px] border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                        channel === 'bank_transfer'
                          ? 'border-[#0D0F12] bg-[#FEFCE8]'
                          : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <Building2 className="w-5 h-5 text-[#0D0F12] shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-[#0D0F12]">Bank Transfer</p>
                        <p className="text-xs text-[#525866]">Instant sandbox virtual account</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-pressed={channel === 'card'}
                      onClick={() => setChannel('card')}
                      className={`p-3.5 rounded-[14px] border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                        channel === 'card'
                          ? 'border-[#0D0F12] bg-[#FEFCE8]'
                          : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                      }`}
                    >
                      <CreditCard className="w-5 h-5 text-[#0D0F12] shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-[#0D0F12]">Card (Sandbox)</p>
                        <p className="text-xs text-[#525866]">Simulated Visa / Mastercard / Verve</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Amount Summary & Initiate Button */}
                <div className="rounded-[16px] bg-[#0D0F12] text-white p-5 space-y-4">
                  {(pricing.introPromoApplied || pricing.discountAmountKobo > 0) && (
                    <div className="space-y-1.5 pb-3 border-b border-white/15 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[#D1D5DB]">
                        <span>Original Price ({pricing.durationLabel})</span>
                        <span className="font-mono line-through tabular-nums">
                          {formatKoboAsNaira(pricing.originalAmountKobo)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[#FDE047] font-semibold">
                        <span>
                          {pricing.introPromoApplied
                            ? `Intro First-Month Discount (${pricing.introPromoCode} · 15% off)`
                            : selectedBilling === 'quarterly'
                              ? 'Quarterly Savings (10% off)'
                              : 'Yearly Savings (2 Months Free)'}
                        </span>
                        <span className="font-mono tabular-nums">
                          -{formatKoboAsNaira(pricing.discountAmountKobo)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[#D1D5DB]">
                        <span>Renewal Price (subsequent cycles)</span>
                        <span className="font-mono text-white tabular-nums">
                          {formatKoboAsNaira(pricing.renewalAmountKobo)}/{selectedBilling === 'monthly' ? 'month' : pricing.durationLabel.toLowerCase()}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#D1D5DB]">
                        {pricing.introPromoApplied ? 'First Month Payable Today (Sandbox)' : 'Total Payable (Sandbox)'}
                      </p>
                      <p className="font-heading text-3xl font-extrabold text-[#FDE047] tabular-nums">
                        {formatKoboAsNaira(pricing.amountKobo)}
                      </p>
                    </div>
                    <div className="text-right text-xs text-[#D1D5DB]">
                      <p className="font-semibold text-white">
                        {PLAN_DEFINITIONS[selectedPlan].name} · {pricing.durationLabel}
                      </p>
                      <p className="font-mono">{pricing.amountKobo.toLocaleString('en-NG')} kobo</p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="highlight"
                    fullWidth
                    isLoading={initiating}
                    onClick={() => void handleInitiatePayment()}
                  >
                    Initiate Sandbox Checkout ({formatKoboAsNaira(pricing.amountKobo)})
                  </Button>
                </div>
              </CardBody>
            </Card>

            {/* Active Payment Instructions & Server Verification */}
            {activePayment && instructions && (
              <Card elevated>
                <CardHeader
                  title="2. Sandbox Payment Verification"
                  description={`Reference: ${activePayment.reference}`}
                  action={
                    <Badge tone={getStatusBadgeTone(activePayment.status)}>
                      {activePayment.status.toUpperCase()}
                    </Badge>
                  }
                />
                <CardBody className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#525866]">
                      <Clock className="w-4 h-4 text-[#0D0F12]" />
                      <span>Payment window countdown:</span>
                      <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                        {activeCountdown}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(activePayment.reference, 'ref')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0F12] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedText === 'ref' ? 'Copied Ref' : 'Copy Reference'}</span>
                    </button>
                  </div>

                  {instructions.bankName ? (
                    <div className="rounded-[14px] border border-[#E5E5E0] bg-white p-4 space-y-3 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                        Sandbox Transfer Details
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <p className="text-xs text-[#525866]">Bank</p>
                          <p className="font-semibold text-[#0D0F12]">{instructions.bankName}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[#525866]">Account Number (Test)</p>
                          <div className="flex items-center gap-2">
                            <p className="font-mono font-bold text-[#0D0F12]">
                              {instructions.accountNumber}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(instructions.accountNumber || '', 'acct')
                              }
                              className="text-xs text-[#525866] hover:text-[#0D0F12] cursor-pointer"
                            >
                              {copiedText === 'acct' ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                        </div>
                        <div>
                          <p className="text-xs text-[#525866]">Amount</p>
                          <p className="font-mono font-bold text-[#0D0F12]">
                            {formatKoboAsNaira(instructions.amountKobo)}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-[#525866]">{instructions.notice}</p>
                    </div>
                  ) : (
                    <div className="rounded-[14px] border border-[#E5E5E0] bg-white p-4 space-y-2 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                        Sandbox Card Authorization Session
                      </p>
                      <p className="text-xs font-mono text-[#0D0F12]">
                        Access Code: {instructions.accessCode}
                      </p>
                      <p className="text-xs text-[#525866]">{instructions.notice}</p>
                    </div>
                  )}

                  {activePayment.status === 'pending' && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#0D0F12]">
                        Run Server-Side Verification (No browser bypass):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={verifying}
                          leftIcon={<CheckCircle2 className="w-4 h-4" />}
                          onClick={() => void handleVerifyPayment('success')}
                        >
                          Verify Test Success
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={verifying}
                          leftIcon={<XCircle className="w-4 h-4" />}
                          onClick={() => void handleVerifyPayment('failed')}
                        >
                          Simulate Failed
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={verifying}
                          leftIcon={<AlertTriangle className="w-4 h-4" />}
                          onClick={() => void handleVerifyPayment('expired')}
                        >
                          Simulate Expired
                        </Button>
                      </div>
                    </div>
                  )}

                  {activePayment.status === 'successful' && (
                    <Alert tone="success" title="Sandbox Payment Verified Server-Side">
                      Your sandbox {PLAN_DEFINITIONS[activePayment.planId].name} subscription entitlements are active in test mode. Return to your dashboard or marketplace to inspect plan-gated products.
                    </Alert>
                  )}

                  {(activePayment.status === 'failed' || activePayment.status === 'expired') && (
                    <Alert tone="error" title={`Payment ${activePayment.status}`}>
                      This transaction closed as {activePayment.status} and did not activate paid entitlements. Initiate a fresh checkout reference above to retry.
                    </Alert>
                  )}
                </CardBody>
              </Card>
            )}
          </div>

          {/* RIGHT: Subscription Entitlement Status, Provider Info & History */}
          <div className="lg:col-span-5 space-y-6">
            <Card>
              <CardHeader
                title="Subscription Entitlement Status"
                description="Evaluated server-side from verified payment records"
                action={
                  <Badge
                    tone={
                      currentEntitlements?.effectiveStatus === 'active'
                        ? currentSub?.cancelAtPeriodEnd || currentEntitlements?.cancelAtPeriodEnd
                          ? 'yellow'
                          : 'emerald'
                        : currentEntitlements?.effectiveStatus === 'expired' ||
                            currentEntitlements?.effectiveStatus === 'cancelled'
                          ? 'red'
                          : 'neutral'
                    }
                  >
                    {currentEntitlements?.effectiveStatus === 'active' &&
                    (currentSub?.cancelAtPeriodEnd || currentEntitlements?.cancelAtPeriodEnd)
                      ? 'CANCELS AT PERIOD END'
                      : (currentEntitlements?.effectiveStatus ?? 'inactive').toUpperCase()}
                  </Badge>
                }
              />
              <CardBody className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#525866]">Active Plan</span>
                  <span className="font-bold text-[#0D0F12]">
                    {currentSub?.planId ? PLAN_DEFINITIONS[currentSub.planId].name : 'None yet'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">Pro Categories Unlocked</span>
                  <span className="font-semibold text-[#0D0F12]">
                    {currentEntitlements?.canAccessProCategories ? 'Yes (All 8 categories)' : 'No (Starter 2 categories)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">Create New Sales</span>
                  <span className="font-semibold text-[#0D0F12]">
                    {currentEntitlements?.canCreateNewSales ? 'Allowed (Sandbox)' : 'Blocked until active'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">Environment</span>
                  <span className="font-mono text-xs font-bold text-[#065F46]">
                    sandbox (liveBillingActive: false)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">Intro 15% First-Month Promo</span>
                  <span className="font-semibold text-[#0D0F12]">
                    {introPromo?.alreadyRedeemed || currentSub?.introPromoRedeemed
                      ? 'Redeemed'
                      : introPromo?.eligible
                        ? 'Eligible (Auto on 1st monthly)'
                        : 'Not eligible'}
                  </span>
                </div>
                {currentSub?.renewalAmountKobo ? (
                  <div className="flex justify-between">
                    <span className="text-[#525866]">Next Renewal Rate</span>
                    <span className="font-mono text-xs font-semibold text-[#0D0F12]">
                      {formatKoboAsNaira(currentSub.renewalAmountKobo)}
                    </span>
                  </div>
                ) : null}
                {currentSub?.expiresAt && (
                  <div className="flex justify-between pt-2 border-t border-[#E5E5E0]">
                    <span className="text-[#525866]">
                      {currentSub.cancelAtPeriodEnd ? 'Access Continues Until' : 'Sandbox Period Ends'}
                    </span>
                    <span className="font-mono text-xs text-[#0D0F12]">
                      {new Date(currentSub.expiresAt).toLocaleDateString('en-NG')}
                    </span>
                  </div>
                )}

                {cancelFeedback && (
                  <Alert tone="info" title="Renewal Update">
                    {cancelFeedback}
                  </Alert>
                )}

                {currentEntitlements?.effectiveStatus === 'active' &&
                  (currentSub?.cancelAtPeriodEnd || currentEntitlements?.cancelAtPeriodEnd) && (
                    <div className="pt-2 border-t border-[#E5E5E0]">
                      <Alert tone="warning" title="Renewal cancelled">
                        Future renewals are stopped. No automatic refund is issued. Your current
                        paid access continues until{' '}
                        {currentSub?.expiresAt
                          ? new Date(currentSub.expiresAt).toLocaleDateString('en-NG')
                          : 'the end of your billing period'}
                        . Billing and payment history remain preserved.
                      </Alert>
                    </div>
                  )}

                {currentEntitlements?.effectiveStatus === 'cancelled' && (
                  <div className="pt-2 border-t border-[#E5E5E0]">
                    <Alert tone="info" title="Subscription cancelled">
                      Your subscription is cancelled. Existing order records, payment history, and
                      billing records remain preserved.
                    </Alert>
                  </div>
                )}

                {currentEntitlements?.effectiveStatus === 'active' &&
                  !currentSub?.cancelAtPeriodEnd &&
                  !currentEntitlements?.cancelAtPeriodEnd && (
                    <div className="pt-3 border-t border-[#E5E5E0] space-y-3">
                      {!confirmCancelOpen ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          fullWidth
                          onClick={() => {
                            setCancelFeedback(null);
                            setConfirmCancelOpen(true);
                          }}
                        >
                          Cancel Renewal
                        </Button>
                      ) : (
                        <div className="rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] p-3.5 space-y-3">
                          <p className="text-xs text-[#0D0F12] leading-relaxed">
                            Cancelling stops future renewals and does <strong>not</strong> issue an
                            automatic refund for your current payment. Your paid access will
                            continue until{' '}
                            <strong>
                              {currentSub?.expiresAt
                                ? new Date(currentSub.expiresAt).toLocaleDateString('en-NG')
                                : 'the end of your current billing period'}
                            </strong>
                            . All billing and payment history remains preserved.
                          </p>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              isLoading={cancelling}
                              onClick={handleCancelRenewal}
                            >
                              Confirm Cancellation
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={cancelling}
                              onClick={() => setConfirmCancelOpen(false)}
                            >
                              Keep Active
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Payment Provider Architecture"
                description={PAYMENT_PROVIDER_COMPARISON.recommendedLabel}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowProviderComparison((p) => !p)}
                  >
                    {showProviderComparison ? 'Hide' : 'Compare'}
                  </Button>
                }
              />
              <CardBody className="space-y-3 text-xs text-[#525866]">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#065F46] shrink-0 mt-0.5" />
                  <span>
                    Paystack recommended for lower local fees (1.5% + ₦100 waived under ₦2,500) and HMAC-SHA512 webhook signatures.
                  </span>
                </div>
                {showProviderComparison && (
                  <div className="pt-2 border-t border-[#E5E5E0] space-y-2">
                    {PAYMENT_PROVIDER_COMPARISON.comparisonRows.map((row) => (
                      <div key={row.criterion} className="rounded-[10px] bg-[#F8F8F6] p-2.5">
                        <p className="font-bold text-[#0D0F12]">{row.criterion}</p>
                        <p className="mt-0.5">
                          <strong>Paystack:</strong> {row.paystack}
                        </p>
                        <p>
                          <strong>Flutterwave:</strong> {row.flutterwave}
                        </p>
                      </div>
                    ))}
                    <p className="text-[11px]">{PAYMENT_PROVIDER_COMPARISON.vatNotice}</p>
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Payment History"
                description="Recent sandbox subscription references"
                action={
                  <button
                    type="button"
                    aria-label="Refresh payment history"
                    onClick={() => void loadSubscriptionAndHistory()}
                    className="p-1.5 rounded-full hover:bg-[#F8F8F6] text-[#525866] cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingHistory ? 'animate-spin' : ''}`} />
                  </button>
                }
              />
              <CardBody className="space-y-2.5">
                {paymentHistory.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#525866] space-y-2">
                    <History className="w-5 h-5 mx-auto text-[#9CA3AF]" />
                    <p>No sandbox payment attempts recorded yet.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E5E0]">
                    {paymentHistory.slice(0, 6).map((item) => (
                      <div
                        key={item.reference}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-[#0D0F12] truncate">
                            {item.reference}
                          </p>
                          <p className="text-[#525866]">
                            {item.planId.toUpperCase()} · {item.billingPeriod} · {item.channel}
                            {item.introPromoApplied ? ' · 15% Intro Promo' : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <div className="flex items-center justify-end gap-1.5">
                            {item.introPromoApplied && item.originalAmountKobo ? (
                              <span className="font-mono text-[11px] text-[#525866] line-through">
                                {formatKoboAsNaira(item.originalAmountKobo)}
                              </span>
                            ) : null}
                            <p className="font-mono font-bold text-[#0D0F12]">
                              {formatKoboAsNaira(item.amountKobo)}
                            </p>
                          </div>
                          <Badge tone={getStatusBadgeTone(item.status)}>{item.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
