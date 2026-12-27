import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Info,
  Lock,
  Plane,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  USA_ESIM_FAQ_ITEMS,
  getUsaEsimDemoProducts,
} from '../data/proProductPagesContent';
import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PLAN_DEFINITIONS,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
} from '../data/pricing';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog';
import { Link, useRouter } from '../lib/RouterContext';

const PLATFORM_FEE_PERCENT = DEFAULT_PLATFORM_FEE_BPS / 100;

function formatKoboNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function UsaEsimPage() {
  const { navigate } = useRouter();
  const esimProducts = useMemo(() => getUsaEsimDemoProducts(), []);
  const activeDemo = esimProducts[0] ?? null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [openFaqId, setOpenFaqId] = useState<string | null>(USA_ESIM_FAQ_ITEMS[0]?.id ?? null);

  const feeKobo = activeDemo
    ? Math.round((activeDemo.resellerSellingPriceKobo * DEFAULT_PLATFORM_FEE_BPS) / 10000)
    : 0;
  const grossMarginKobo = activeDemo
    ? activeDemo.resellerSellingPriceKobo - activeDemo.supplierCostKobo - feeKobo
    : 0;

  const proIntro = calculateIntroMonthlyPricing('pro');
  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  const proYearly = calculatePlanPricing('pro', 'yearly');

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12] flex flex-col">
      <MarketingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-white border-b border-[#E5E5E0] py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-3.5 py-1.5 text-xs font-bold">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pro Only Category</span>
                </div>

                <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-[1.08]">
                  USA travel data eSIM services for Pro storefronts
                </h1>

                <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                  Built for international travellers and remote teams looking for prepaid US data
                  via eSIM QR profile—prepared as a Pro-only digital product category pending
                  approved telecom supplier integration.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/signup?plan=pro')}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Start on Pro</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-6 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    Compare Plans
                  </Link>
                  <Link
                    to="/marketplace?category=USA%20eSIM%20services"
                    rel="nofollow"
                    className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#0D0F12] hover:underline px-2 py-2 whitespace-nowrap"
                  >
                    <span>View in Marketplace</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <p className="text-xs text-[#525866] leading-relaxed">
                  Pro is{' '}
                  <strong className="text-[#0D0F12]">
                    {formatNairaCurrency(PLAN_DEFINITIONS.pro.monthlyPriceNaira)}/month
                  </strong>{' '}
                  ({proIntro.formattedFirstMonthTotal} first month for eligible new monthly
                  subscribers). Starter does not include USA eSIM services. No free plan.
                </p>
              </div>

              {/* Status Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 sm:p-7 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                        Activation &amp; Supplier Status
                      </p>
                      <h2 className="font-heading text-xl font-extrabold mt-1">
                        Sandbox Demo — No Live Activation
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#FDE047] text-[11px] font-bold whitespace-nowrap">
                      Demo Only
                    </span>
                  </div>

                  <p className="text-sm text-[#D1D5DB] leading-relaxed">
                    USA eSIM QR provisioning is <strong className="text-white">not live yet</strong>.
                    Underlying US carrier networks, exact device compatibility lists, hotspot/voice/SMS
                    terms, and additional plan sizes remain unconfirmed pending supplier onboarding.
                  </p>

                  <div className="rounded-[12px] bg-white/5 border border-white/10 p-3.5 text-xs text-[#D1D5DB]">
                    Requires an eSIM-capable, carrier-unlocked device in general. Compatibility with
                    any specific phone model is not guaranteed prior to live supplier verification.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Flow Preview */}
        <section id="preview" className="scroll-mt-20 py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                  Labelled Activation Flow Preview
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
                  Preview the planned USA eSIM customer journey
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  Step through the sandbox workflow for our sole catalogue demo entry (
                  <strong className="text-[#0D0F12]">USA 10GB Travel Data eSIM — 30 Days</strong>).
                  No real eSIM profile or QR code is issued.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-4 py-2 text-xs font-bold self-start lg:self-auto whitespace-nowrap">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demonstration Only — No Live QR Issued</span>
              </div>
            </div>

            {activeDemo && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Step Controls */}
                <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-6">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { num: 1 as const, label: '1. Device Check' },
                      { num: 2 as const, label: '2. Demo Plan' },
                      { num: 3 as const, label: '3. Simulated QR Step' },
                    ].map((item) => (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => setStep(item.num)}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          step === item.num
                            ? 'bg-[#0D0F12] text-white'
                            : 'bg-[#F8F8F6] text-[#525866] border border-[#E5E5E0] hover:border-[#0D0F12]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {step === 1 && (
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center shrink-0">
                          <Smartphone className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                            General eSIM Activation Requirements
                          </h3>
                          <p className="text-sm text-[#525866] leading-relaxed">
                            Customers generally need an eSIM-capable, carrier-unlocked device and a
                            Wi-Fi connection during installation. Specific compatible models and
                            regional hardware exclusions are pending live supplier verification.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <span>Continue to Demo Plan</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center shrink-0">
                          <Plane className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[11px] font-bold text-[#0D0F12]">
                            Demo Record · {activeDemo.productId}
                          </span>
                          <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                            {activeDemo.name}
                          </h3>
                          <p className="text-sm text-[#525866] leading-relaxed">
                            {activeDemo.description}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] p-3.5 flex items-start gap-2.5 text-xs text-[#0D0F12]">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="leading-relaxed">
                          Category overview copy references 5GB and unlimited travel plans as
                          illustrative examples, but only this <strong>10GB / 30 Days</strong> demo
                          listing exists in the current catalogue.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <span>Preview Simulated QR Step</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <div className="rounded-[16px] border border-dashed border-[#0D0F12]/40 bg-[#F8F8F6] p-6 flex flex-col sm:flex-row items-center gap-5">
                        <div className="w-24 h-24 rounded-[14px] bg-white border border-[#E5E5E0] flex items-center justify-center shrink-0">
                          <QrCode className="w-12 h-12 text-[#0D0F12]/40" aria-hidden="true" />
                        </div>
                        <div className="space-y-1.5 text-center sm:text-left">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#0D0F12] text-[#FDE047] text-[11px] font-bold">
                            Placeholder Only — Not Scannable
                          </span>
                          <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                            Simulated QR Profile Delivery
                          </h3>
                          <p className="text-xs text-[#525866] leading-relaxed">
                            Once an approved live eSIM supplier is connected, verified orders will
                            deliver an activation profile here. No live eSIM is provisioned in
                            sandbox mode.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-5 py-2.5 text-xs font-semibold cursor-pointer"
                      >
                        Restart Preview
                      </button>
                    </div>
                  )}
                </div>

                {/* Economics Card */}
                <div className="lg:col-span-5 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 flex flex-col justify-between space-y-6">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E0]">
                      <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                        Demo Listing Economics
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12]">
                        Simulated
                      </span>
                    </div>

                    <dl className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Demo Supplier Label</dt>
                        <dd className="font-semibold text-[#0D0F12]">
                          {activeDemo.supplierDisplayName}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Access Tier</dt>
                        <dd className="font-semibold text-[#0D0F12]">{activeDemo.accessTier}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Demo Wholesale Cost</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          {formatKoboNaira(activeDemo.supplierCostKobo)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Illustrative Retail Price</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          {formatKoboNaira(activeDemo.resellerSellingPriceKobo)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">
                          Platform fee ({PLATFORM_FEE_PERCENT}%, deducted from selling price)
                        </dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          -{formatKoboNaira(feeKobo)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E5E0]">
                        <dt className="font-semibold text-[#0D0F12]">
                          Illustrative margin (before gateway fee)
                        </dt>
                        <dd className="font-heading text-lg font-extrabold text-[#065F46] tabular-nums">
                          {formatKoboNaira(grossMarginKobo)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <p className="text-[11px] text-[#525866] leading-relaxed pt-4 border-t border-[#E5E5E0]">
                    Illustrative demo data only. Payment gateway fees are estimated separately. No
                    extra {PLATFORM_FEE_PERCENT}% surcharge is added to the customer.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Key Disclosures */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Device Compatibility
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Compatibility depends on having an eSIM-capable, carrier-unlocked handset. Do not
                promise universal device compatibility before verified supplier lists are published.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Coverage Unconfirmed
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Underlying US carrier partners, 4G/5G speeds, hotspot/tethering rules, and voice or
                SMS support will only be confirmed once live supplier integration is complete.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Pro-Only Backend Gating
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                USA eSIM services are restricted to active Pro subscribers and enforced server-side.
                Starter accounts cannot sell USA eSIM products.
              </p>
            </article>
          </div>
        </section>

        {/* Pro Pricing CTA */}
        <section className="py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[22px] bg-[#0D0F12] text-white p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="space-y-3 max-w-xl">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                  Pro Subscription Access
                </p>
                <h2 className="font-heading text-3xl font-extrabold">
                  {formatNairaCurrency(PLAN_DEFINITIONS.pro.monthlyPriceNaira)}/month
                </h2>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">
                  Eligible new monthly subscribers receive {INTRO_MONTHLY_DISCOUNT_PERCENT}% off
                  their first month only ({proIntro.formattedFirstMonthTotal}). Quarterly saves 10%
                  ({proQuarterly.formattedTotal}); yearly gives 2 months free (
                  {proYearly.formattedTotal}). No free plan.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/signup?plan=pro')}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3 text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  <span>Open Pro Store</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <Link
                  to="/pricing"
                  className="inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/15 text-white px-6 py-3 text-sm font-semibold whitespace-nowrap"
                >
                  Compare Starter &amp; Pro
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="py-14 lg:py-20 bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">FAQs</p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                USA eSIM questions answered
              </h2>
            </div>

            <div className="space-y-3">
              {USA_ESIM_FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-[16px] bg-[#F8F8F6] border border-[#E5E5E0] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="font-heading text-sm sm:text-base font-bold text-[#0D0F12]">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#525866] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm text-[#525866] leading-relaxed border-t border-[#E5E5E0]/70 pt-3">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
