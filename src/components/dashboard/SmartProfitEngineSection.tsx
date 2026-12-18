import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Lightbulb,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  LoadingState,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import type { AnalyticsDatePreset, SmartProfitEngineReport } from '../../lib/analytics';
import { apiRequest } from '../../lib/firebase';
import { formatKoboAsNaira, nairaToKobo, type SubscriptionEntitlements } from '../../lib/payments';
import {
  calculateSmartProfitOptionAKobo,
  DEFAULT_OPTION_A_PLATFORM_FEE_PERCENT,
  type SmartProfitOptionAKoboResult,
} from '../../lib/profitEngine';
import { useRouter } from '../../lib/RouterContext';

interface SmartProfitApiResponse {
  entitlements: SubscriptionEntitlements;
  report: SmartProfitEngineReport;
}

export function SmartProfitEngineSection() {
  const { subscriptionEntitlements, getIdToken } = useAuth();
  const { navigate } = useRouter();

  const canAccessPro = Boolean(subscriptionEntitlements?.canAccessSmartProfitEngine);
  const [preset, setPreset] = useState<AnalyticsDatePreset>('30d');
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
  const [serverSimBusy, setServerSimBusy] = useState(false);
  const [serverSimResult, setServerSimResult] = useState<SmartProfitOptionAKoboResult | null>(null);

  const loadSmartProfit = useCallback(async () => {
    if (!canAccessPro) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<SmartProfitApiResponse>(
        `/api/v1/analytics/smart-profit?preset=${encodeURIComponent(preset)}`,
        { idToken: token },
      );
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Smart Profit Engine.');
    } finally {
      setLoading(false);
    }
  }, [canAccessPro, getIdToken, preset]);

  useEffect(() => {
    void loadSmartProfit();
  }, [loadSmartProfit]);

  const liveSimulation = useMemo(() => {
    const costKobo = nairaToKobo(Number(unitCostNaira) || 0);
    const sellKobo = nairaToKobo(Number(unitSellingNaira) || 0);
    const units = Math.max(1, Math.trunc(Number(monthlyUnits) || 1));
    const perOrder = Math.max(1, Math.min(50, Math.trunc(Number(unitsPerOrder) || 1)));
    const bps = Math.round(Math.max(0, Math.min(50, Number(platformFeePercent) || 2.5)) * 100);
    return calculateSmartProfitOptionAKobo({
      unitCostKobo: costKobo,
      unitSellingPriceKobo: sellKobo,
      monthlyUnits: units,
      unitsPerOrder: perOrder,
      platformFeeRateBps: bps,
    });
  }, [monthlyUnits, platformFeePercent, unitCostNaira, unitSellingNaira, unitsPerOrder]);

  const handleServerSimulate = async () => {
    setServerSimBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<{ simulation: SmartProfitOptionAKoboResult }>(
        '/api/v1/analytics/simulate-profit',
        {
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
          },
        },
      );
      setServerSimResult(res.simulation);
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
          description="Actual M6 ledger profit reconciliation, Option A break-even simulator (2.5% + estimated Paystack fee), target margin recommendations, and deterministic store insights."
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
                  <li>• Standard Business Analytics Overview</li>
                  <li>• Profit & Loss (P&L) CSV Export</li>
                  <li>• 2 Starter product categories with single store markup</li>
                </ul>
              </div>
              <div className="rounded-[12px] border border-[#0D0F12] bg-white p-4 space-y-2">
                <p className="font-bold text-[#0D0F12]">Pro Plan (₦18,000 / month)</p>
                <ul className="text-xs text-[#0D0F12] space-y-1">
                  <li>• Full Smart Profit Engine reconciled to M6 Ledger</li>
                  <li>• Option A Break-Even & 15% / 25% / 35% Price Recommendations</li>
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

  const displayedSim = serverSimResult ?? liveSimulation;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Pro-Exclusive Profit Intelligence"
        title="Smart Profit Engine (Option A)"
        description="Deterministic integer-kobo margin modeling: 2.5% HUSTLE HUB platform fee + separately estimated Paystack gateway fee (1.5% + ₦100, waived under ₦2,500, capped at ₦2,000)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Smart Profit Window"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AnalyticsDatePreset)}
              className="rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D0F12]"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="this_month">This Month</option>
              <option value="all">All Time</option>
            </select>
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

      {error && (
        <Alert tone="error" title="Smart Profit Engine">
          {error}
        </Alert>
      )}

      {loading && !report ? (
        <LoadingState rows={5} label="Reconciling M6 ledger and calculating Option A targets..." />
      ) : (
        <>
          {/* 01. Actual Profit Reconciled to M6 Ledger */}
          {report && (
            <div className="space-y-4">
              {!report.actualProfit.reconciledFromLedger && (
                <Alert
                  tone="error"
                  title={`Ledger Reconciliation Discrepancy (${report.actualProfit.reconciliation.errorCount} error${report.actualProfit.reconciliation.errorCount === 1 ? '' : 's'})`}
                >
                  <p className="mb-2">
                    reconcileResellerLedger() detected mismatches between order snapshots, withdrawals, and double-entry ledger entries. Historical ledger records remain unmodified for auditability.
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
                <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                  <div>
                    <p className="text-xs text-[#525866]">Period Paid Revenue</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.periodKpis.grossPaidRevenueKobo)}
                    </p>
                    <p className="text-[11px] text-[#525866]">
                      Cost: {formatKoboAsNaira(report.actualProfit.periodKpis.supplierCostKobo)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Gross Reseller Margin</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.periodKpis.grossResellerMarginKobo)}
                    </p>
                    <p className="text-[11px] text-[#525866]">Before Option A fees</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Platform Fee (2.5%)</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.periodKpis.platformFeesKobo)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Est. Gateway Fees</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.periodKpis.gatewayFeesKobo)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Period Net Earnings</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.periodKpis.netProfitKobo)}
                    </p>
                    <p className="text-[11px] text-[#525866]">
                      {report.actualProfit.periodKpis.netMarginPercent}% net margin
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#525866]">Wallet Available (Ledger)</p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(report.actualProfit.ledgerSummary.availableBalanceKobo)}
                    </p>
                    <p className="text-[11px] text-[#525866]">
                      Pending: {formatKoboAsNaira(report.actualProfit.ledgerSummary.pendingEarningsKobo)}
                    </p>
                  </div>
                </CardBody>
              </Card>
            </div>
          )}

          {/* 02. Option A Interactive Profit Simulator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-6">
              <CardHeader
                title="02. Option A Margin & Break-Even Simulator"
                description="No customer surcharge: platform (2.5%) + estimated Paystack fee are deducted from margin."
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
                </div>
                <Input
                  label="HUSTLE HUB Platform Fee (%)"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={platformFeePercent}
                  helperText="Confirmed Option A default is 2.5% (250 bps). Paystack fee is estimated separately."
                  onChange={(e) => {
                    setServerSimResult(null);
                    setPlatformFeePercent(e.target.value);
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={serverSimBusy}
                  onClick={() => void handleServerSimulate()}
                >
                  Verify Calculation on Server
                </Button>
              </CardBody>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader
                title="Option A Simulation Breakdown"
                description={
                  serverSimResult
                    ? 'Server-verified kobo simulation result'
                    : 'Live Option A kobo preview (Paystack fee estimated in sandbox)'
                }
                action={
                  <Badge tone={displayedSim.isViable ? 'emerald' : 'red'}>
                    {displayedSim.isViable ? 'Checkout Eligible' : 'Blocked (< Break-Even)'}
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
                    <p className="text-xs text-[#525866]">Projected Monthly Net Profit</p>
                    <p
                      className={`mt-1 font-heading text-2xl font-extrabold tabular-nums ${
                        displayedSim.monthlyNetProfitKobo > 0 ? 'text-[#0D0F12]' : 'text-[#DC2626]'
                      }`}
                    >
                      {formatKoboAsNaira(displayedSim.monthlyNetProfitKobo)}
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
                    <span className="text-[#525866]">Per-Order Platform Fee ({(displayedSim.platformFeeRateBps / 100).toFixed(1)}%)</span>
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
                    <span className="text-[#525866]">Net Margin per Unit</span>
                    <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.unitMarginKobo)} ({displayedSim.netMarginPercent}%)
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#525866]">Minimum Break-Even Price / Unit</span>
                    <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                      {formatKoboAsNaira(displayedSim.breakEvenUnitPriceKobo)}
                    </span>
                  </div>
                </div>

                {!displayedSim.isViable && (
                  <Alert tone="error" title="Checkout Block Protection (422)">
                    Selling below {formatKoboAsNaira(displayedSim.breakEvenUnitPriceKobo)} fails to cover wholesale cost plus 2.5% platform fee and estimated Paystack fee. Checkout rejects negative-margin prices rather than clamping earnings to ₦0.
                  </Alert>
                )}
              </CardBody>
            </Card>
          </div>

          {/* 03. Deterministic Rule-Based Insights */}
          {report && (
            <Card>
              <CardHeader
                title="03. Deterministic Store Profit Insights"
                description="Honest rule-based observations derived strictly from your store orders and Option A fee rules (never fabricated)."
                action={<Lightbulb className="w-4 h-4 text-[#0D0F12]" />}
              />
              <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {report.insights.map((ins) => (
                  <div
                    key={ins.id}
                    className={`rounded-[10px] border p-4 space-y-1.5 ${
                      ins.severity === 'warning'
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : ins.severity === 'positive'
                          ? 'border-[#10B981] bg-[#ECFDF5]'
                          : 'border-[#E5E5E0] bg-[#F8F8F6]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {ins.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                      ) : ins.severity === 'positive' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                      ) : (
                        <TrendingUp className="w-4 h-4 text-[#0D0F12] shrink-0" />
                      )}
                      <p className="text-xs font-bold text-[#0D0F12]">{ins.title}</p>
                    </div>
                    <p className="text-xs text-[#525866] leading-relaxed">{ins.detail}</p>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          {/* 04. Selling Price Recommendations Table */}
          {report && (
            <Card>
              <CardHeader
                title="04. Selling Price Recommendations (15% / 25% / 35% Net Targets)"
                description="Exact Option A pricing floors and net margin targets across eligible catalog items (including CODM Top-Ups)."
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
                      <th className="py-3 px-4 font-semibold">Margin Health</th>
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
                        <td className="py-3 px-4">
                          <Badge tone={rec.underpricedAlert ? 'red' : 'emerald'}>
                            {rec.underpricedAlert
                              ? 'Underpriced'
                              : `${rec.currentEvaluation.netMarginPercent}% net`}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          )}

          <div className="flex items-center gap-2 text-xs text-[#525866]">
            <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            <span>{report?.methodologyNote}</span>
          </div>
        </>
      )}
    </div>
  );
}
