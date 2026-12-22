import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
  Eye,
  Lightbulb,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import {
  ANALYTICS_DATE_PRESETS,
  type AnalyticsDatePreset,
  type SellingPriceRecommendationRow,
  type SmartProfitEngineReport,
  type SmartProfitInsightSourceType,
  type SmartProfitTrendGranularity,
} from '../../lib/analytics';
import { apiRequest } from '../../lib/firebase';
import { formatKoboAsNaira, nairaToKobo, type SubscriptionEntitlements } from '../../lib/payments';
import {
  calculateSmartProfitOptionAKobo,
  computeCustomTargetMarginScenario,
  DEFAULT_OPTION_A_PLATFORM_FEE_PERCENT,
  type CustomTargetMarginScenarioResult,
  type SmartProfitOptionAKoboResult,
} from '../../lib/profitEngine';
import { useRouter } from '../../lib/RouterContext';

interface SmartProfitApiResponse {
  entitlements: SubscriptionEntitlements;
  report: SmartProfitEngineReport;
}

type ProfitabilityPanelTab =
  | 'highest_profit'
  | 'highest_revenue'
  | 'lowest_margin'
  | 'refund_risk'
  | 'needs_adjustment'
  | 'weak_negative';

const PROFITABILITY_TABS: Array<{ id: ProfitabilityPanelTab; label: string }> = [
  { id: 'highest_profit', label: 'Highest Net Profit' },
  { id: 'highest_revenue', label: 'Highest Revenue' },
  { id: 'lowest_margin', label: 'Lowest Margin' },
  { id: 'refund_risk', label: 'High Refund Risk' },
  { id: 'needs_adjustment', label: 'Needs Price Adjustment' },
  { id: 'weak_negative', label: 'Weak / Negative' },
];

function getInsightProvenanceBadge(sourceType: SmartProfitInsightSourceType): {
  label: string;
  tone: 'emerald' | 'yellow' | 'navy';
} {
  if (sourceType === 'verified_actual') {
    return { label: 'Verified Actual', tone: 'emerald' };
  }
  if (sourceType === 'sandbox_estimate') {
    return { label: 'Sandbox Estimate', tone: 'yellow' };
  }
  return { label: 'Rule Suggestion', tone: 'navy' };
}

function formatAxisNaira(value: number): string {
  const num = Number(value) || 0;
  if (Math.abs(num) >= 1_000_000) return `₦${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `₦${Math.round(num / 1_000)}k`;
  return `₦${Math.round(num)}`;
}

export function SmartProfitEngineSection() {
  const { subscriptionEntitlements, getIdToken } = useAuth();
  const { navigate } = useRouter();

  const canAccessPro = Boolean(subscriptionEntitlements?.canAccessSmartProfitEngine);
  const [preset, setPreset] = useState<AnalyticsDatePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [granularity, setGranularity] = useState<SmartProfitTrendGranularity>('daily');
  const [periodOtherPerOrderNaira, setPeriodOtherPerOrderNaira] = useState('0');
  const [periodOtherPerUnitNaira, setPeriodOtherPerUnitNaira] = useState('0');

  const [loading, setLoading] = useState(canAccessPro);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<SmartProfitEngineReport | null>(null);

  // Interactive Option A Simulator state (Naira inputs, defaults to 2.5% platform fee)
  const [unitCostNaira, setUnitCostNaira] = useState('6800');
  const [unitSellingNaira, setUnitSellingNaira] = useState('10200');
  const [monthlyUnits, setMonthlyUnits] = useState('30');
  const [unitsPerOrder, setUnitsPerOrder] = useState('1');
  const [platformFeePercent, setPlatformFeePercent] = useState(
    String(DEFAULT_OPTION_A_PLATFORM_FEE_PERCENT),
  );
  const [simOtherOrderNaira, setSimOtherOrderNaira] = useState('0');
  const [simOtherUnitNaira, setSimOtherUnitNaira] = useState('0');
  const [targetMarginPercent, setTargetMarginPercent] = useState('25');

  const [serverSimBusy, setServerSimBusy] = useState(false);
  const [serverSimResult, setServerSimResult] = useState<{
    simulation: SmartProfitOptionAKoboResult;
    targetScenario: CustomTargetMarginScenarioResult | null;
  } | null>(null);

  const [activeProfitTab, setActiveProfitTab] = useState<ProfitabilityPanelTab>('highest_profit');
  const [scenarioModalRow, setScenarioModalRow] = useState<SellingPriceRecommendationRow | null>(null);

  const loadSmartProfit = useCallback(async () => {
    if (!canAccessPro) {
      setLoading(false);
      return;
    }
    if (preset === 'custom' && (!customStart || !customEnd)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const qs = new URLSearchParams({
        preset,
        granularity,
        otherCostPerOrderKobo: String(Math.max(0, nairaToKobo(Number(periodOtherPerOrderNaira) || 0))),
        otherCostPerUnitKobo: String(Math.max(0, nairaToKobo(Number(periodOtherPerUnitNaira) || 0))),
      });
      if (preset === 'custom' && customStart && customEnd) {
        qs.set('startDate', customStart);
        qs.set('endDate', customEnd);
      }
      const res = await apiRequest<SmartProfitApiResponse>(
        `/api/v1/analytics/smart-profit?${qs.toString()}`,
        { idToken: token },
      );
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Smart Profit Engine.');
    } finally {
      setLoading(false);
    }
  }, [
    canAccessPro,
    customEnd,
    customStart,
    getIdToken,
    granularity,
    periodOtherPerOrderNaira,
    periodOtherPerUnitNaira,
    preset,
  ]);

  useEffect(() => {
    void loadSmartProfit();
  }, [loadSmartProfit]);

  const liveSimulation = useMemo(() => {
    const costKobo = nairaToKobo(Number(unitCostNaira) || 0);
    const sellKobo = nairaToKobo(Number(unitSellingNaira) || 0);
    const units = Math.max(1, Math.trunc(Number(monthlyUnits) || 1));
    const perOrder = Math.max(1, Math.min(50, Math.trunc(Number(unitsPerOrder) || 1)));
    const bps = Math.round(Math.max(0, Math.min(50, Number(platformFeePercent) || 2.5)) * 100);
    const otherPerOrderKobo = Math.max(0, nairaToKobo(Number(simOtherOrderNaira) || 0));
    const otherPerUnitKobo = Math.max(0, nairaToKobo(Number(simOtherUnitNaira) || 0));
    const targetPct = Math.max(1, Math.min(75, Number(targetMarginPercent) || 25));

    const simulation = calculateSmartProfitOptionAKobo({
      unitCostKobo: costKobo,
      unitSellingPriceKobo: sellKobo,
      monthlyUnits: units,
      unitsPerOrder: perOrder,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo: otherPerOrderKobo,
      otherCostPerUnitKobo: otherPerUnitKobo,
    });
    const targetScenario = computeCustomTargetMarginScenario({
      unitCostKobo: costKobo,
      targetNetMarginPercent: targetPct,
      monthlyUnits: units,
      unitsPerOrder: perOrder,
      platformFeeRateBps: bps,
      otherCostPerOrderKobo: otherPerOrderKobo,
      otherCostPerUnitKobo: otherPerUnitKobo,
    });
    return { simulation, targetScenario };
  }, [
    monthlyUnits,
    platformFeePercent,
    simOtherOrderNaira,
    simOtherUnitNaira,
    targetMarginPercent,
    unitCostNaira,
    unitSellingNaira,
    unitsPerOrder,
  ]);

  const handleServerSimulate = async () => {
    setServerSimBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<{
        simulation: SmartProfitOptionAKoboResult;
        targetScenario?: CustomTargetMarginScenarioResult;
      }>('/api/v1/analytics/simulate-profit', {
        method: 'POST',
        idToken: token,
        body: {
          unitCostKobo: Math.max(100, nairaToKobo(Number(unitCostNaira) || 1)),
          unitSellingPriceKobo: Math.max(100, nairaToKobo(Number(unitSellingNaira) || 1)),
          monthlyUnits: Math.max(1, Math.trunc(Number(monthlyUnits) || 1)),
          unitsPerOrder: Math.max(1, Math.min(50, Math.trunc(Number(unitsPerOrder) || 1))),
          platformFeeRateBps: Math.round(
            Math.max(0, Math.min(50, Number(platformFeePercent) || 2.5)) * 100,
          ),
          otherCostPerOrderKobo: Math.max(0, nairaToKobo(Number(simOtherOrderNaira) || 0)),
          otherCostPerUnitKobo: Math.max(0, nairaToKobo(Number(simOtherUnitNaira) || 0)),
          targetNetMarginPercent: Math.max(1, Math.min(75, Number(targetMarginPercent) || 25)),
        },
      });
      setServerSimResult({
        simulation: res.simulation,
        targetScenario: res.targetScenario ?? null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run server verification.');
    } finally {
      setServerSimBusy(false);
    }
  };

  if (!canAccessPro) {
    return (
      <div className="space-y-6">
        <PageHeader
          kicker="Pro-Exclusive Profit Intelligence"
          title="Smart Profit Engine"
          description="Actual M6 ledger profit reconciliation, Option A break-even & custom target simulator (2.5% + estimated Paystack fee), 6-panel product rankings, and provenance-tagged store insights."
          action={<Badge tone="yellow">Pro Plan Only</Badge>}
        />

        <Card>
          <CardHeader
            title="Upgrade to Pro to Unlock the Smart Profit Engine"
            description="Your account currently does not hold an active Pro sandbox subscription."
            action={<Lock className="w-5 h-5 text-[#0D0F12]" />}
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="rounded-[12px] border border-[#E5E5E0] bg-[#F8F8F6] p-4 space-y-2">
                <p className="font-bold text-[#0D0F12]">Starter Plan (₦5,000 / month)</p>
                <ul className="text-xs text-[#525866] space-y-1">
                  <li>• Standard Business Analytics Overview & P&L CSV Export</li>
                  <li>• Full 138-country Virtual Numbers Directory & Mobile Airtime</li>
                  <li>• Single store markup pricing workflow</li>
                </ul>
              </div>
              <div className="rounded-[12px] border border-[#0D0F12] bg-white p-4 space-y-2">
                <p className="font-bold text-[#0D0F12]">Pro Plan (₦18,000 / month)</p>
                <ul className="text-xs text-[#0D0F12] space-y-1">
                  <li>• Full Smart Profit Engine reconciled to M6 Ledger</li>
                  <li>• Custom Target Margin, Multi-Price Scenarios & 6 Product Rankings</li>
                  <li>• Call of Duty Mobile (CODM) Top-Ups & all Pro categories</li>
                  <li>• Products, Marketing, and Customer CSV Exports</li>
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                onClick={() => navigate('/checkout?plan=pro&billing=monthly')}
              >
                Activate Pro Sandbox (₦18,000/mo)
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/dashboard?section=analytics')}
              >
                Return to Analytics Overview
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  const displayedSim = serverSimResult?.simulation ?? liveSimulation.simulation;
  const displayedTarget = serverSimResult?.targetScenario ?? liveSimulation.targetScenario;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Pro-Exclusive Profit Intelligence"
        title="Smart Profit Engine (Option A)"
        description="Deterministic integer-kobo profitability: 2.5% HUSTLE HUB platform fee + separately estimated Paystack gateway fee (1.5% + ₦100, waived < ₦2,500, capped at ₦2,000)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Smart Profit Window"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AnalyticsDatePreset)}
              className="rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D0F12]"
            >
              {ANALYTICS_DATE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-[10px] border border-[#E5E5E0] bg-white p-0.5">
              {(['daily', 'weekly', 'monthly'] as SmartProfitTrendGranularity[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`px-2.5 py-1 rounded-[8px] text-xs font-semibold capitalize cursor-pointer ${
                    granularity === g
                      ? 'bg-[#0D0F12] text-white'
                      : 'text-[#525866] hover:text-[#0D0F12]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadSmartProfit()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {preset === 'custom' && (
        <Card padding="sm">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Input
                label="UTC Start Date"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </div>
            <div className="w-44">
              <Input
                label="UTC End Date"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={!customStart || !customEnd}
              onClick={() => void loadSmartProfit()}
            >
              Apply Custom UTC Range
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <Alert tone="error" title="Smart Profit Engine">
          {error}
        </Alert>
      )}

      {loading && !report ? (
        <LoadingState rows={5} label="Reconciling M6 ledger and computing Option A profitability..." />
      ) : (
        <>
          {/* 01. Actual Profit Reconciled to M6 Ledger + Period Extra Costs */}
          {report && (
            <div className="space-y-4">
              {!report.actualProfit.reconciledFromLedger && (
                <Alert
                  tone="error"
                  title={`Ledger Reconciliation Discrepancy (${report.actualProfit.reconciliation.errorCount} error${report.actualProfit.reconciliation.errorCount === 1 ? '' : 's'})`}
                >
                  <p className="mb-2">
                    reconcileResellerLedger() detected mismatches between order snapshots, withdrawals, and double-entry ledger entries. Historical ledger records remain unmodified.
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-xs">
                    {report.actualProfit.reconciliation.discrepancies
                      .filter((d) => d.severity === 'error')
                      .slice(0, 5)
                      .map((d) => (
                        <li key={`${d.code}_${d.resourceId}`}>
                          <span className="font-mono font-semibold">{d.code}</span> ({d.resourceId}): {d.message}
                        </li>
                      ))}
                  </ul>
                </Alert>
              )}

              <Card>
                <CardHeader
                  title="01. Actual Profit Calculator (Reconciled to M6 Ledger)"
                  description={`Window: ${report.dateRange.label} · Checked ${report.actualProfit.reconciliation.checkedTransactionCount} ledger tx · ${report.actualProfit.reconciliation.checkedOrderCount} orders · ${report.actualProfit.reconciliation.checkedWithdrawalCount} withdrawals`}
                  action={
                    report.actualProfit.reconciledFromLedger ? (
                      report.actualProfit.reconciliation.warningCount > 0 ? (
                        <Badge tone="yellow">
                          Reconciled ({report.actualProfit.reconciliation.warningCount} legacy note)
                        </Badge>
                      ) : (
                        <Badge tone="emerald">M6 Ledger Reconciled</Badge>
                      )
                    ) : (
                      <Badge tone="red">
                        Discrepancy ({report.actualProfit.reconciliation.errorCount})
                      </Badge>
                    )
                  }
                />
                <CardBody className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-[10px] border border-[#E5E5E0] bg-[#F8F8F6] p-3.5">
                      <p className="text-xs text-[#525866]">Period Paid Revenue</p>
                      <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                        {formatKoboAsNaira(report.actualProfit.periodKpis.grossPaidRevenueKobo)}
                      </p>
                      <p className="text-[11px] text-[#525866] tabular-nums">
                        Supply Cost: {formatKoboAsNaira(report.actualProfit.periodKpis.supplierCostKobo)} · {report.actualProfit.periodKpis.paidOrdersCount} paid orders
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-[#E5E5E0] bg-[#F8F8F6] p-3.5">
                      <p className="text-xs text-[#525866]">Gross Margin & Option A Fees</p>
                      <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                        {formatKoboAsNaira(report.actualProfit.periodKpis.grossResellerMarginKobo)}
                      </p>
                      <p className="text-[11px] text-[#525866] tabular-nums">
                        2.5% Platform: {formatKoboAsNaira(report.actualProfit.periodKpis.platformFeesKobo)} · Paystack est.: {formatKoboAsNaira(report.actualProfit.periodKpis.gatewayFeesKobo)}
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-[#E5E5E0] bg-white p-3.5">
                      <p className="text-xs text-[#525866]">Period Ledger Net Earnings</p>
                      <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                        {formatKoboAsNaira(report.actualProfit.periodKpis.netProfitKobo)}
                      </p>
                      <p className="text-[11px] text-[#525866] tabular-nums">
                        {report.actualProfit.periodKpis.netMarginPercent}% net margin · Wallet avail: {formatKoboAsNaira(report.actualProfit.ledgerSummary.availableBalanceKobo)}
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-[#0D0F12] bg-[#FEFCE8]/60 p-3.5">
                      <p className="text-xs font-semibold text-[#0D0F12]">Adjusted Net Profit</p>
                      <p
                        className={`mt-1 font-heading text-xl font-extrabold tabular-nums ${
                          report.actualProfit.adjustedNetProfitKobo >= 0
                            ? 'text-[#0D0F12]'
                            : 'text-[#DC2626]'
                        }`}
                      >
                        {formatKoboAsNaira(report.actualProfit.adjustedNetProfitKobo)}
                      </p>
                      <p className="text-[11px] text-[#525866] tabular-nums">
                        Promo/Custom: -{formatKoboAsNaira(report.actualProfit.additionalPromoOrCustomCostsKobo)} · Referral Rewards: -{formatKoboAsNaira(report.actualProfit.qualifiedReferralRewardsKobo)}
                      </p>
                    </div>
                  </div>

                  {/* Period Additional Transaction / Promo Costs + Prior Period Delta */}
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-3 border-t border-[#E5E5E0]">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-44">
                        <Input
                          label="Other Cost / Order (₦)"
                          type="number"
                          min="0"
                          step="10"
                          value={periodOtherPerOrderNaira}
                          onChange={(e) => setPeriodOtherPerOrderNaira(e.target.value)}
                        />
                      </div>
                      <div className="w-44">
                        <Input
                          label="Other Cost / Unit (₦)"
                          type="number"
                          min="0"
                          step="10"
                          value={periodOtherPerUnitNaira}
                          onChange={(e) => setPeriodOtherPerUnitNaira(e.target.value)}
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void loadSmartProfit()}
                      >
                        Recalculate Period
                      </Button>
                    </div>

                    <div className="text-xs text-[#525866] flex flex-wrap items-center gap-3 tabular-nums">
                      <span className="font-semibold text-[#0D0F12]">Period Comparison:</span>
                      {report.trendAnalysis.periodComparison.hasPreviousWindow ? (
                        <>
                          <span>vs {report.trendAnalysis.periodComparison.previousLabel}</span>
                          <span>
                            Revenue:{' '}
                            <strong className="text-[#0D0F12]">
                              {report.trendAnalysis.periodComparison.revenueDeltaPercent === null
                                ? 'N/A (₦0 prior)'
                                : `${report.trendAnalysis.periodComparison.revenueDeltaPercent > 0 ? '+' : ''}${report.trendAnalysis.periodComparison.revenueDeltaPercent}%`}
                            </strong>
                          </span>
                          <span>
                            Net Profit:{' '}
                            <strong className="text-[#0D0F12]">
                              {report.trendAnalysis.periodComparison.netProfitDeltaPercent === null
                                ? 'N/A (₦0 prior)'
                                : `${report.trendAnalysis.periodComparison.netProfitDeltaPercent > 0 ? '+' : ''}${report.trendAnalysis.periodComparison.netProfitDeltaPercent}%`}
                            </strong>
                          </span>
                        </>
                      ) : (
                        <span>{report.trendAnalysis.periodComparison.previousLabel}</span>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>
            </div>
          )}

          {/* 02. Option A Interactive Simulator & Custom Target Margin Calculator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-6">
              <CardHeader
                title="02. Option A Simulator & Target Margin Calculator"
                description="Integer-kobo modeling: zero customer checkout surcharge; platform (2.5%) + est. Paystack + optional custom costs deduct from reseller margin."
                action={<Calculator className="w-4 h-4 text-[#0D0F12]" />}
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Unit Supply Cost (₦)"
                    type="number"
                    min="1"
                    step="50"
                    value={unitCostNaira}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setUnitCostNaira(e.target.value);
                    }}
                  />
                  <Input
                    label="Planned Unit Selling Price (₦)"
                    type="number"
                    min="1"
                    step="50"
                    value={unitSellingNaira}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setUnitSellingNaira(e.target.value);
                    }}
                  />
                  <Input
                    label="Monthly Units Sold"
                    type="number"
                    min="1"
                    step="1"
                    value={monthlyUnits}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setMonthlyUnits(e.target.value);
                    }}
                  />
                  <Input
                    label="Units per Order (Basket Size)"
                    type="number"
                    min="1"
                    max="50"
                    step="1"
                    value={unitsPerOrder}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setUnitsPerOrder(e.target.value);
                    }}
                  />
                  <Input
                    label="Other Cost / Order (₦)"
                    type="number"
                    min="0"
                    step="10"
                    value={simOtherOrderNaira}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setSimOtherOrderNaira(e.target.value);
                    }}
                  />
                  <Input
                    label="Other Cost / Unit (₦)"
                    type="number"
                    min="0"
                    step="10"
                    value={simOtherUnitNaira}
                    onChange={(e) => {
                      setServerSimResult(null);
                      setSimOtherUnitNaira(e.target.value);
                    }}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="HUSTLE HUB Platform Fee (%)"
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={platformFeePercent}
                    helperText="Confirmed Option A default is 2.5% (250 bps)."
                    onChange={(e) => {
                      setServerSimResult(null);
                      setPlatformFeePercent(e.target.value);
                    }}
                  />
                  <Input
                    label="Custom Target Net Margin (%)"
                    type="number"
                    min="1"
                    max="75"
                    step="1"
                    value={targetMarginPercent}
                    helperText="Calculates required selling price (1%–75%)."
                    onChange={(e) => {
                      setServerSimResult(null);
                      setTargetMarginPercent(e.target.value);
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={serverSimBusy}
                    onClick={() => void handleServerSimulate()}
                  >
                    Verify Simulation & Target on Server
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setServerSimResult(null);
                      setUnitSellingNaira(String(Math.round(displayedTarget.recommendedUnitPriceKobo / 100)));
                    }}
                  >
                    Apply Target Price ({formatKoboAsNaira(displayedTarget.recommendedUnitPriceKobo)})
                  </Button>
                </div>
              </CardBody>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader
                title="Option A Simulation & Target Breakdown"
                description={
                  serverSimResult
                    ? 'Server-verified kobo calculation'
                    : 'Live Option A kobo preview (Paystack fee estimated in sandbox)'
                }
                action={
                  <Badge tone={displayedSim.isAdjustedViable ? 'emerald' : 'red'}>
                    {displayedSim.isAdjustedViable ? 'Checkout Eligible' : 'Below Break-Even'}
                  </Badge>
                }
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#525866]">Projected Monthly Revenue</p>
                    <p className="mt-1 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.monthlyGrossRevenueKobo)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Projected Adjusted Net Profit</p>
                    <p
                      className={`mt-1 font-heading text-2xl font-extrabold tabular-nums ${
                        displayedSim.monthlyAdjustedNetProfitKobo > 0
                          ? 'text-[#0D0F12]'
                          : 'text-[#DC2626]'
                      }`}
                    >
                      {formatKoboAsNaira(displayedSim.monthlyAdjustedNetProfitKobo)}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[#E5E5E0] text-xs border-t border-[#E5E5E0]">
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Customer Checkout Total (Zero Surcharge)</span>
                    <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.perOrderSellingKobo)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">
                      Per-Order Platform Fee ({(displayedSim.platformFeeRateBps / 100).toFixed(1)}%)
                    </span>
                    <span className="font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.perOrderPlatformFeeKobo)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Per-Order Est. Paystack Fee (Sandbox)</span>
                    <span className="font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.perOrderGatewayFeeKobo)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Per-Order Custom / Promo Cost</span>
                    <span className="font-mono text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.perOrderAdditionalCostKobo)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Adjusted Net Margin per Unit</span>
                    <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.adjustedUnitMarginKobo)} (
                      {displayedSim.adjustedNetMarginPercent}%)
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Minimum Break-Even Price / Unit</span>
                    <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.adjustedBreakEvenUnitPriceKobo)}
                    </span>
                  </div>
                </div>

                {/* Custom Target-Margin Result & Honest Market Price Status */}
                <div className="rounded-[10px] border border-[#E5E5E0] bg-[#F8F8F6] p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0D0F12]">
                      Recommended Price for {displayedTarget.targetNetMarginPercent}% Net Margin
                    </span>
                    <span className="font-mono font-extrabold text-sm text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedTarget.recommendedUnitPriceKobo)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866]">
                    <span>External Market Benchmark:</span>
                    <span className="font-semibold text-[#0D0F12]">Not Connected (null)</span>
                  </div>
                  <p className="text-[11px] text-[#525866]">{displayedTarget.marketPriceNote}</p>
                </div>

                {!displayedSim.isViable && (
                  <Alert tone="error" title="Checkout Block Protection (422)">
                    Selling below {formatKoboAsNaira(displayedSim.breakEvenUnitPriceKobo)} fails to cover wholesale cost plus 2.5% platform fee and estimated Paystack fee. Checkout rejects negative-margin prices rather than clamping earnings to ₦0.
                  </Alert>
                )}
              </CardBody>
            </Card>
          </div>

          {/* 03. Trend Analysis, Product Demand & Customer Retention Patterns */}
          {report && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-8">
                <CardHeader
                  title={`03. Revenue & Net Profit Trend (${report.trendAnalysis.granularity.toUpperCase()})`}
                  description="Verified paid/completed revenue and net reseller earnings (refunds & failed orders excluded)."
                  action={<BarChart3 className="w-4 h-4 text-[#0D0F12]" />}
                />
                <CardBody>
                  {report.trendAnalysis.series.length === 0 ||
                  report.actualProfit.periodKpis.paidOrdersCount === 0 ? (
                    <EmptyState
                      title="No paid trend activity in this UTC window"
                      description="Paid and fulfilled orders for the selected date range will populate daily, weekly, and monthly profitability curves automatically."
                    />
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={report.trendAnalysis.series}
                          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: '#525866' }}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={formatAxisNaira}
                            tick={{ fontSize: 11, fill: '#525866' }}
                            tickLine={false}
                            width={58}
                          />
                          <Tooltip
                            formatter={(val, name) => [
                              `₦${Number(val ?? 0).toLocaleString('en-NG')}`,
                              name === 'revenueNaira' ? 'Paid Revenue' : 'Net Earnings',
                            ]}
                          />
                          <Area
                            type="monotone"
                            dataKey="revenueNaira"
                            name="revenueNaira"
                            stroke="#0D0F12"
                            fill="#FDE047"
                            fillOpacity={0.35}
                            strokeWidth={2}
                          />
                          <Area
                            type="monotone"
                            dataKey="netProfitNaira"
                            name="netProfitNaira"
                            stroke="#059669"
                            fill="#10B981"
                            fillOpacity={0.25}
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardBody>
              </Card>

              <Card className="lg:col-span-4">
                <CardHeader
                  title="Customer & Demand Patterns"
                  description="Verified store cohort behaviour & top demand"
                  action={<Users className="w-4 h-4 text-[#0D0F12]" />}
                />
                <CardBody className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] p-3">
                      <p className="text-[#525866]">Unique Buyers</p>
                      <p className="mt-0.5 font-heading text-lg font-extrabold text-[#0D0F12] tabular-nums">
                        {report.trendAnalysis.customerPatterns.uniqueBuyers}
                      </p>
                      <p className="text-[11px] text-[#525866]">
                        {report.trendAnalysis.customerPatterns.newBuyers} new ·{' '}
                        {report.trendAnalysis.customerPatterns.returningBuyers} returning
                      </p>
                    </div>
                    <div className="rounded-[10px] bg-[#F8F8F6] border border-[#E5E5E0] p-3">
                      <p className="text-[#525866]">Repeat Rate</p>
                      <p className="mt-0.5 font-heading text-lg font-extrabold text-[#0D0F12] tabular-nums">
                        {report.trendAnalysis.customerPatterns.repeatPurchaseRatePercent}%
                      </p>
                      <p className="text-[11px] text-[#525866] tabular-nums">
                        Avg {report.trendAnalysis.customerPatterns.averageOrdersPerBuyer} orders/buyer
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#E5E5E0] pt-3">
                    <p className="font-bold text-[#0D0F12]">Top Product Demand</p>
                    {report.trendAnalysis.productDemand.length === 0 ? (
                      <p className="text-[#525866]">
                        Insufficient sales data to rank unit demand in this window.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {report.trendAnalysis.productDemand.slice(0, 4).map((d) => (
                          <div key={d.productId} className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0D0F12] truncate">{d.productName}</p>
                              <p className="text-[11px] text-[#525866]">
                                {d.unitsSold} units · {d.revenueSharePercent}% share
                              </p>
                            </div>
                            <span className="font-mono font-semibold text-[#0D0F12] tabular-nums shrink-0">
                              {formatKoboAsNaira(d.revenueKobo)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardBody>
              </Card>
            </div>
          )}

          {/* 04. Product Profitability Rankings (6 Panels) */}
          {report && (
            <Card>
              <CardHeader
                title="04. Product Profitability Panels"
                description="Live store order rankings separated from untested zero-sale items."
                action={
                  <Badge tone={report.productProfitability.hasInsufficientData ? 'neutral' : 'emerald'}>
                    {report.productProfitability.hasInsufficientData
                      ? 'Insufficient Sales Data'
                      : `${report.productProfitability.soldProductCount} Active SKUs`}
                  </Badge>
                }
              />
              <CardBody className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {PROFITABILITY_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveProfitTab(t.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        activeProfitTab === t.id
                          ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                          : 'bg-white text-[#525866] border-[#E5E5E0] hover:bg-[#F8F8F6] hover:text-[#0D0F12]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {activeProfitTab === 'needs_adjustment' ? (
                  report.productProfitability.needsPriceAdjustment.length === 0 ? (
                    <EmptyState
                      title="No SKUs currently require price adjustment"
                      description="All eligible catalog products pass Option A break-even and clear the 12% net margin floor."
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {report.productProfitability.needsPriceAdjustment.map((rec) => (
                        <div
                          key={rec.productId}
                          className="rounded-[10px] border border-[#F59E0B] bg-[#FFFBEB] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-[#0D0F12]">{rec.productName}</p>
                            <Badge tone={rec.underpricedAlert ? 'red' : 'yellow'}>
                              {rec.underpricedAlert
                                ? 'Below Break-Even'
                                : `${rec.currentEvaluation.netMarginPercent}% net`}
                            </Badge>
                          </div>
                          <p className="text-[#525866] tabular-nums">
                            Current: {formatKoboAsNaira(rec.currentSellingPriceKobo)} · 15% Target:{' '}
                            <strong className="text-[#0D0F12]">
                              {formatKoboAsNaira(rec.recommended15PercentKobo)}
                            </strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  )
                ) : (() => {
                  const rows =
                    activeProfitTab === 'highest_profit'
                      ? report.productProfitability.highestNetProfit
                      : activeProfitTab === 'highest_revenue'
                        ? report.productProfitability.highestRevenue
                        : activeProfitTab === 'lowest_margin'
                          ? report.productProfitability.lowestMargin
                          : activeProfitTab === 'refund_risk'
                            ? report.productProfitability.highRefundRisk
                            : report.productProfitability.weakOrNegativeProfitability;

                  if (rows.length === 0) {
                    return (
                      <EmptyState
                        title={
                          report.productProfitability.hasInsufficientData
                            ? 'Insufficient sales data for product profitability ranking'
                            : 'No products match this profitability condition'
                        }
                        description={
                          report.productProfitability.hasInsufficientData
                            ? 'No verified paid orders exist in this period yet. Profitability panels never fabricate placeholder sales.'
                            : 'Good news — no products in this period triggered this risk or low-margin condition.'
                        }
                      />
                    );
                  }

                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                            <th className="py-2.5 px-3 font-semibold">Product</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Units / Orders</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Paid Revenue</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Net Earnings</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Net Margin</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Refund Rate</th>
                            <th className="py-2.5 px-3 font-semibold">Tier</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E0]">
                          {rows.map((p) => (
                            <tr key={p.productId}>
                              <td className="py-2.5 px-3">
                                <p className="font-semibold text-[#0D0F12]">{p.productName}</p>
                                <p className="text-[11px] text-[#525866]">
                                  {p.category}
                                  {p.isDemoData ? ' · Demo Data' : ''}
                                </p>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {p.unitsSold} / {p.paidOrders}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {formatKoboAsNaira(p.grossRevenueKobo)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                                  p.netProfitKobo <= 0 ? 'text-[#DC2626]' : 'text-[#0D0F12]'
                                }`}
                              >
                                {formatKoboAsNaira(p.netProfitKobo)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {p.marginPercent}%
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                {p.refundRatePercent}%
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge
                                  tone={
                                    p.tierLabel === 'High Refund Risk' || p.tierLabel === 'Low Margin'
                                      ? 'red'
                                      : p.tierLabel === 'Top Earner'
                                        ? 'emerald'
                                        : 'neutral'
                                  }
                                >
                                  {p.tierLabel}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </CardBody>
            </Card>
          )}

          {/* 05. Selling Price Recommendations & Multi-Price Scenarios */}
          {report && (
            <Card>
              <CardHeader
                title="05. Selling Price Recommendations & Multi-Price Scenarios"
                description="Exact Option A pricing floors and net margin targets across eligible items. External market benchmarks remain disconnected unless explicitly integrated."
              />
              <CardBody className="p-0 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                      <th className="py-3 px-4 font-semibold">Product</th>
                      <th className="py-3 px-3 font-semibold text-right">Wholesale Cost</th>
                      <th className="py-3 px-3 font-semibold text-right">Your Price</th>
                      <th className="py-3 px-3 font-semibold text-right">Break-Even Min</th>
                      <th className="py-3 px-3 font-semibold text-right">15% Net Target</th>
                      <th className="py-3 px-3 font-semibold text-right">25% Net Target</th>
                      <th className="py-3 px-3 font-semibold text-right">35% Net Target</th>
                      <th className="py-3 px-3 font-semibold">Market Feed</th>
                      <th className="py-3 px-4 font-semibold">Health & Scenarios</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {report.priceRecommendations.map((rec) => (
                      <tr key={rec.productId} className="hover:bg-[#F8F8F6]/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0D0F12]">{rec.productName}</p>
                          <p className="text-[11px] text-[#525866]">
                            {rec.category} {rec.isDemoData ? '· Demo Data' : ''}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#525866]">
                          {formatKoboAsNaira(rec.supplierCostKobo)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0D0F12]">
                          {formatKoboAsNaira(rec.currentSellingPriceKobo)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(rec.breakEvenPriceKobo)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(rec.recommended15PercentKobo)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0D0F12]">
                          {formatKoboAsNaira(rec.recommended25PercentKobo)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D0F12]">
                          {formatKoboAsNaira(rec.recommended35PercentKobo)}
                        </td>
                        <td className="py-3 px-3 text-[#525866]">Not connected</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Badge tone={rec.underpricedAlert ? 'red' : 'emerald'}>
                              {rec.underpricedAlert
                                ? 'Underpriced'
                                : `${rec.currentEvaluation.netMarginPercent}% net`}
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={<Eye className="w-3 h-3" />}
                              onClick={() => setScenarioModalRow(rec)}
                            >
                              Scenarios
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          )}

          {/* 06. Deterministic Rule-Based & Verified Insights with Explicit Provenance */}
          {report && (
            <Card>
              <CardHeader
                title="06. Profit Insights (Tagged by Evidence Source)"
                description="Every insight distinguishes Verified Actuals, Sandbox Estimates, and deterministic Rule Suggestions."
                action={<Lightbulb className="w-4 h-4 text-[#0D0F12]" />}
              />
              <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {report.insights.map((ins) => {
                  const prov = getInsightProvenanceBadge(ins.sourceType);
                  return (
                    <div
                      key={ins.id}
                      className={`rounded-[10px] border p-4 space-y-2 ${
                        ins.severity === 'warning'
                          ? 'border-[#F59E0B] bg-[#FFFBEB]'
                          : ins.severity === 'positive'
                            ? 'border-[#10B981] bg-[#ECFDF5]'
                            : 'border-[#E5E5E0] bg-[#F8F8F6]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {ins.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                          ) : ins.severity === 'positive' ? (
                            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-[#0D0F12] shrink-0" />
                          )}
                          <p className="text-xs font-bold text-[#0D0F12]">{ins.title}</p>
                        </div>
                        <Badge tone={prov.tone}>{prov.label}</Badge>
                      </div>
                      <p className="text-xs text-[#525866] leading-relaxed">{ins.detail}</p>
                      <p className="text-[11px] font-mono text-[#525866]">
                        Basis: {ins.metricBasis}
                      </p>
                    </div>
                  );
                })}
              </CardBody>
            </Card>
          )}

          <div className="flex items-center gap-2 text-xs text-[#525866]">
            <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
            <span>{report?.methodologyNote}</span>
          </div>
        </>
      )}

      {/* Multi-Price Scenario Comparison Modal */}
      <Modal
        isOpen={Boolean(scenarioModalRow)}
        onClose={() => setScenarioModalRow(null)}
        title={
          scenarioModalRow
            ? `Multi-Price Scenarios — ${scenarioModalRow.productName}`
            : 'Price Scenarios'
        }
        description={
          scenarioModalRow
            ? `Supply cost: ${formatKoboAsNaira(scenarioModalRow.supplierCostKobo)} · External Market Price: Not connected`
            : ''
        }
        footer={
          <Button variant="primary" size="sm" onClick={() => setScenarioModalRow(null)}>
            Close
          </Button>
        }
      >
        {scenarioModalRow && (
          <div className="space-y-4 text-xs">
            <Alert tone="info" title="External Market Feed Status">
              {scenarioModalRow.marketPriceNote}
            </Alert>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]">
                    <th className="py-2 px-2.5 font-semibold">Scenario</th>
                    <th className="py-2 px-2.5 font-semibold text-right">Sell Price</th>
                    <th className="py-2 px-2.5 font-semibold text-right">2.5% + Gateway</th>
                    <th className="py-2 px-2.5 font-semibold text-right">Net Profit</th>
                    <th className="py-2 px-2.5 font-semibold text-right">Adj. Margin %</th>
                    <th className="py-2 px-2.5 font-semibold">Checkout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {scenarioModalRow.scenarios.map((sc) => (
                    <tr key={sc.label}>
                      <td className="py-2 px-2.5 font-semibold text-[#0D0F12]">{sc.label}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {formatKoboAsNaira(sc.unitSellingPriceKobo)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#525866]">
                        {formatKoboAsNaira(sc.perOrderPlatformFeeKobo + sc.perOrderGatewayFeeKobo)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums">
                        {formatKoboAsNaira(sc.perOrderAdjustedNetProfitKobo)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {sc.adjustedNetMarginPercent}%
                      </td>
                      <td className="py-2 px-2.5">
                        <Badge tone={sc.isCheckoutViable ? 'emerald' : 'red'}>
                          {sc.isCheckoutViable ? 'Allowed' : 'Blocked'}
                        </Badge>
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
