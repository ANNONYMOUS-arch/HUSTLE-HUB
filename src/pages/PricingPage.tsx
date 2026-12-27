import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  Minus,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  BILLING_PERIOD_OPTIONS,
  BillingPeriod,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  INTRO_MONTHLY_PROMO_CODE,
  PLAN_DEFINITIONS,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
} from '../data/pricing';
import { PLAN_COMPARISON_MATRIX } from '../data/mockCatalog';
import { PRICING_FAQ_ITEMS } from '../data/commercialPagesContent';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog';
import { estimatePaystackGatewayFeeKobo } from '../lib/orders';
import { Link, useRouter } from '../lib/RouterContext';

const FEE_SAMPLE_AMOUNTS_NAIRA = [2000, 5000, 10000, 25000, 150000];
const PLATFORM_FEE_PERCENT = DEFAULT_PLATFORM_FEE_BPS / 100;

export function PricingPage() {
  const { navigate } = useRouter();
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [sampleOrderNaira, setSampleOrderNaira] = useState<number>(10000);
  const [openFaqId, setOpenFaqId] = useState<string>(PRICING_FAQ_ITEMS[0].id);

  const starterPlan = PLAN_DEFINITIONS.starter;
  const proPlan = PLAN_DEFINITIONS.pro;
  const starterPricing = calculatePlanPricing('starter', billingPeriod);
  const proPricing = calculatePlanPricing('pro', billingPeriod);
  const starterIntro = calculateIntroMonthlyPricing('starter');
  const proIntro = calculateIntroMonthlyPricing('pro');
  const isMonthly = billingPeriod === 'monthly';

  const sampleOrderKobo = sampleOrderNaira * 100;
  const platformFeeKobo = Math.round((sampleOrderKobo * DEFAULT_PLATFORM_FEE_BPS) / 10000);
  const gatewayFeeKobo = estimatePaystackGatewayFeeKobo(sampleOrderKobo);
  const totalFeesKobo = platformFeeKobo + gatewayFeeKobo;
  const netBeforeCostKobo = sampleOrderKobo - totalFeesKobo;
  const flatFeeWaived = sampleOrderKobo < 250_000;
  const gatewayCapApplied = gatewayFeeKobo === 200_000;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1 bg-[linear-gradient(135deg,#FFFBEB_0%,#FEF3C7_100%)]">
        {/* Hero */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#FDE68A]/80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-extrabold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                New Subscriber Offer: {INTRO_MONTHLY_DISCOUNT_PERCENT}% Off First Month ({INTRO_MONTHLY_PROMO_CODE})
              </span>
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Simple, transparent plans for digital resellers
            </h1>
            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl mx-auto">
              Compare Starter and Pro subscription pricing, billing-cycle savings, and order fee
              structure before you open your store.
            </p>
          </div>
        </section>

        {/* Billing Toggle + Plan Cards */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#FDE68A]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center gap-3 mb-12">
              <div
                role="radiogroup"
                aria-label="Subscription billing period"
                className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl sm:rounded-full bg-white border border-[#E5E5E0] shadow-xs"
              >
                {BILLING_PERIOD_OPTIONS.map((option) => {
                  const isSelected = billingPeriod === option.id;
                  const isMonthlyOption = option.id === 'monthly';
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setBillingPeriod(option.id)}
                      className={[
                        'px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2',
                        isSelected
                          ? 'bg-[#0D0F12] text-white shadow-xs'
                          : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]',
                      ].join(' ')}
                    >
                      <span>{option.label}</span>
                      {isMonthlyOption && (
                        <span
                          className={[
                            'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide uppercase leading-none',
                            isSelected
                              ? 'bg-[#FDE047] text-[#0D0F12]'
                              : 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]',
                          ].join(' ')}
                        >
                          {INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {isMonthly ? (
                <div className="inline-flex max-w-full items-start sm:items-center justify-center gap-2 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl sm:rounded-full px-4 py-2 sm:py-1.5 text-left sm:text-center">
                  <Tag className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                  <span>
                    Intro Offer: {INTRO_MONTHLY_DISCOUNT_PERCENT}% off first monthly payment only for
                    eligible new subscribers · Renews at standard monthly price
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[#525866] text-center">
                  Totals reflect full billing cycle payable in Nigerian Naira (sandbox pricing — no live charges).
                </p>
              )}
            </div>

            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-6 items-stretch">
              {/* Starter */}
              <div
                className={[
                  'relative rounded-[20px] bg-white p-8 flex flex-col justify-between shadow-[0_2px_10px_rgba(13,15,18,0.03)]',
                  isMonthly ? 'border-2 border-[#10B981]/50' : 'border border-[#E5E5E0]',
                ].join(' ')}
              >
                {isMonthly && (
                  <div className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#059669] text-white text-[11px] font-extrabold tracking-wide uppercase shadow-sm">
                    <Tag className="w-3 h-3" aria-hidden="true" />
                    <span>{INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF · 1st Month</span>
                  </div>
                )}
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                      {starterPlan.name}
                    </h2>
                    <span className="px-3 py-1 rounded-full bg-[#F8F8F6] text-xs font-semibold text-[#525866]">
                      Essential Plan
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#0D0F12] mt-2">{starterPlan.positioning}</p>

                  <div className="mt-6 pb-6 border-b border-[#E5E5E0] space-y-2">
                    {isMonthly ? (
                      <>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <p className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums">
                            {starterIntro.formattedFirstMonthTotal}
                          </p>
                          <span className="text-sm font-medium text-[#525866]">first month</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#0D0F12] font-bold">
                            {starterIntro.savingsBadge}
                          </span>
                          <span className="text-[#525866] line-through tabular-nums">
                            {starterIntro.formattedRegularMonthly}
                          </span>
                        </div>
                        <p className="text-xs text-[#525866]">
                          {starterIntro.renewalNote} after the first month (new subscribers only)
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <p className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums">
                            {starterPricing.formattedTotal}
                          </p>
                          <span className="text-sm font-medium text-[#525866]">
                            for {starterPricing.durationLabel}
                          </span>
                        </div>
                        {starterPricing.savingsNote && (
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#0D0F12] font-bold">
                              {starterPricing.savingsNote}
                            </span>
                            <span className="text-[#525866] line-through tabular-nums">
                              {starterPricing.formattedRegularTotal}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <ul className="mt-6 space-y-3">
                    {starterPlan.features.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
                        <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8">
                  <button
                    type="button"
                    onClick={() => navigate(`/signup?plan=starter&billing=${billingPeriod}`)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#0D0F12] bg-white text-[#0D0F12] hover:bg-[#F8F8F6] px-6 py-3.5 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>{starterPlan.ctaLabel}</span>
                  </button>
                </div>
              </div>

              {/* Pro */}
              <div className="relative rounded-[20px] bg-white text-[#0D0F12] border-2 border-[#FDE047] p-8 flex flex-col justify-between shadow-[0_18px_40px_-16px_rgba(13,15,18,0.16)]">
                {isMonthly && (
                  <div className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-[11px] font-extrabold tracking-wide uppercase shadow-sm">
                    <Tag className="w-3 h-3" aria-hidden="true" />
                    <span>{INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF · 1st Month</span>
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                      {proPlan.name}
                    </h2>
                    {proPlan.badgeText && (
                      <span className="px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wide">
                        {proPlan.badgeText}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#374151] mt-2">{proPlan.positioning}</p>

                  <div className="mt-6 pb-6 border-b border-[#E5E5E0] space-y-2">
                    {isMonthly ? (
                      <>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <p className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums">
                            {proIntro.formattedFirstMonthTotal}
                          </p>
                          <span className="text-sm font-medium text-[#525866]">first month</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] font-bold">
                            {proIntro.savingsBadge}
                          </span>
                          <span className="text-[#525866] line-through tabular-nums">
                            {proIntro.formattedRegularMonthly}
                          </span>
                        </div>
                        <p className="text-xs text-[#525866]">
                          {proIntro.renewalNote} after the first month (new subscribers only)
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <p className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums">
                            {proPricing.formattedTotal}
                          </p>
                          <span className="text-sm font-medium text-[#525866]">
                            for {proPricing.durationLabel}
                          </span>
                        </div>
                        {proPricing.savingsNote && (
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] font-bold">
                              {proPricing.savingsNote}
                            </span>
                            <span className="text-[#525866] line-through tabular-nums">
                              {proPricing.formattedRegularTotal}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {proPlan.featuresPrefix && (
                    <p className="text-xs font-bold uppercase tracking-wider text-[#92400E] mt-6 mb-3">
                      {proPlan.featuresPrefix}
                    </p>
                  )}

                  <ul className="space-y-3">
                    {proPlan.features.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
                        <span className="w-4 h-4 rounded-full bg-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3" aria-hidden="true" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8">
                  <button
                    type="button"
                    onClick={() => navigate(`/signup?plan=pro&billing=${billingPeriod}`)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer"
                  >
                    <span>{proPlan.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Sandbox Disclosure */}
            <div className="max-w-5xl mx-auto mt-8 rounded-[16px] bg-white border border-[#E5E5E0] px-5 py-4 flex items-start gap-3 text-xs text-[#525866]">
              <AlertCircle className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="text-[#0D0F12]">Sandbox Mode Notice:</strong> Subscription
                checkout and order payments on HUSTLE HUB currently run in sandbox mode with
                simulated transactions. No live billing, card charges, or real supplier fulfilment
                are active yet.
              </p>
            </div>
          </div>
        </section>

        {/* Plan Comparison Table */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#FDE68A]/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="space-y-2 text-center max-w-2xl mx-auto">
              <p className="text-xs font-bold tracking-wider uppercase text-[#92400E]">
                Entitlements Comparison
              </p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Starter vs Pro at a glance
              </h2>
            </div>

            <div className="overflow-x-auto rounded-[20px] border border-[#FDE68A] bg-white shadow-xs">
              <table className="w-full text-left border-collapse min-w-[560px]">
                <thead>
                  <tr className="border-b border-[#E5E5E0] bg-white">
                    <th className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-[#525866]">
                      Feature / Category
                    </th>
                    <th className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-[#525866]">
                      Group
                    </th>
                    <th className="py-4 px-5 text-sm font-extrabold text-[#0D0F12] font-heading">
                      Starter
                    </th>
                    <th className="py-4 px-5 text-sm font-extrabold text-[#0D0F12] font-heading bg-[#FEFCE8]">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0] text-sm">
                  {PLAN_COMPARISON_MATRIX.map((row) => {
                    const featureHrefMap: Record<string, string> = {
                      'Virtual numbers': '/virtual-numbers',
                      'Mobile airtime and data': '/airtime-data',
                      'Gaming products': '/gaming',
                      'Digital gift cards': '/gift-cards',
                      'USA eSIM services': '/usa-esim',
                    };
                    const featureHref = featureHrefMap[row.feature] ?? null;
                    return (
                      <tr key={row.feature} className="bg-white/70">
                        <td className="py-3.5 px-5 font-medium text-[#0D0F12]">
                          {featureHref ? (
                            <Link to={featureHref} className="underline decoration-[#E5E5E0] hover:decoration-[#0D0F12] underline-offset-4">
                              {row.feature}
                            </Link>
                          ) : (
                            row.feature
                          )}
                        </td>
                      <td className="py-3.5 px-5 text-[#525866]">{row.categoryGroup}</td>
                      <td className="py-3.5 px-5">
                        {row.starter === 'Included' ? (
                          <span className="inline-flex items-center gap-1.5 text-[#065F46] font-semibold">
                            <Check className="w-4 h-4" aria-hidden="true" />
                            Included
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[#525866]">
                            <Minus className="w-4 h-4" aria-hidden="true" />
                            {row.starter}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 bg-[#FEFCE8]/60 font-semibold text-[#0D0F12]">
                        {row.pro === 'Deferred / Unavailable' ? (
                          <span className="inline-flex items-center gap-1.5 text-[#525866] font-normal">
                            <Minus className="w-4 h-4" aria-hidden="true" />
                            {row.pro}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                            {row.pro}
                          </span>
                        )}
                      </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Order Fees Transparency */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#FDE68A]/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold tracking-wider uppercase text-[#92400E]">
                Transaction Fee Transparency
              </p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                {PLATFORM_FEE_PERCENT}% platform fee &amp; estimated gateway fee
              </h2>
              <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                Alongside your monthly subscription, completed storefront orders include a{' '}
                <strong className="text-[#0D0F12]">{PLATFORM_FEE_PERCENT}% HUSTLE HUB platform fee</strong>.
                Payment gateway processing fees are modeled separately using Paystack Nigeria’s
                standard rate (<span className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-[#E5E5E0]">1.5% + ₦100</span>,
                ₦100 waived below ₦2,500, capped at ₦2,000) as a sandbox estimate.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-[20px] bg-white border border-[#E5E5E0] p-6 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                  Choose an example order total
                </p>
                <div className="flex flex-wrap gap-2">
                  {FEE_SAMPLE_AMOUNTS_NAIRA.map((amount) => {
                    const active = sampleOrderNaira === amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => setSampleOrderNaira(amount)}
                        className={[
                          'px-4 py-2 rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                          active
                            ? 'bg-[#0D0F12] text-white'
                            : 'bg-[#F8F8F6] text-[#0D0F12] border border-[#E5E5E0] hover:bg-[#ECECE7]',
                        ].join(' ')}
                      >
                        {formatNairaCurrency(amount)}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-3 border-t border-[#E5E5E0] flex items-start gap-2.5 text-xs text-[#525866]">
                  <ShieldCheck className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    Gateway fees shown here are sandbox estimates only until live Paystack
                    settlement verification is activated. Your actual reseller margin also subtracts
                    the product supply cost.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-[20px] bg-[#0D0F12] text-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/15">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                    Illustrative Fee Breakdown
                  </span>
                  <span className="font-mono text-xs text-[#A1A7B3]">Sandbox Estimate</span>
                </div>
                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#D1D5DB]">Customer order total</dt>
                    <dd className="font-mono font-bold tabular-nums text-white">
                      {formatNairaCurrency(sampleOrderNaira)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#D1D5DB]">
                      HUSTLE HUB platform fee ({PLATFORM_FEE_PERCENT}%)
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#FCA5A5]">
                      -{formatNairaCurrency(platformFeeKobo / 100)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[#D1D5DB]">
                      Est. Paystack gateway fee
                      {flatFeeWaived && (
                        <span className="block text-[11px] text-[#A1A7B3]">
                          ₦100 flat fee waived below ₦2,500
                        </span>
                      )}
                      {gatewayCapApplied && (
                        <span className="block text-[11px] text-[#A1A7B3]">
                          ₦2,000 gateway fee cap applied
                        </span>
                      )}
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#FCA5A5]">
                      -{formatNairaCurrency(gatewayFeeKobo / 100)}
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-4">
                    <dt className="font-semibold text-white">Total combined fees</dt>
                    <dd className="font-mono font-bold tabular-nums text-[#FDE047]">
                      -{formatNairaCurrency(totalFeesKobo / 100)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 text-xs text-[#A1A7B3]">
                    <dt>Remaining before product supply cost</dt>
                    <dd className="font-mono tabular-nums text-white">
                      {formatNairaCurrency(netBeforeCostKobo / 100)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing FAQ */}
        <section className="py-14 lg:py-20 bg-transparent">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center space-y-3 mb-10">
              <p className="text-xs font-bold tracking-wider uppercase text-[#92400E]">
                Pricing FAQ
              </p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Common questions about billing &amp; fees
              </h2>
            </div>

            <div className="rounded-[20px] bg-white border border-[#FDE68A] divide-y divide-[#E5E5E0] shadow-xs">
              {PRICING_FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                const panelId = `${item.id}-panel`;
                const buttonId = `${item.id}-button`;
                return (
                  <div key={item.id}>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqId((prev) => (prev === item.id ? '' : item.id))}
                      className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F1F1EC] transition-colors cursor-pointer first:rounded-t-[20px] last:rounded-b-[20px]"
                    >
                      <span className="font-heading text-base font-bold text-[#0D0F12]">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#525866] shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        className="px-6 pb-5 text-sm text-[#525866] leading-relaxed"
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-12 rounded-[24px] bg-[#FDE047] p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0D0F12]">
                  Ready to explore your storefront?
                </h2>
                <p className="text-sm text-[#1F2937]">
                  Learn more <Link to="/about" className="underline font-semibold">about HUSTLE HUB</Link>{' '}
                  or browse answers in our <Link to="/help" className="underline font-semibold">Help Centre</Link>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-7 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Your Store</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
