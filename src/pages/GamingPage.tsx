import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Gamepad2,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  GAMING_FAQ_ITEMS,
  getGamingDemoProducts,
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

export function GamingPage() {
  const { navigate } = useRouter();
  const gamingProducts = useMemo(() => getGamingDemoProducts(), []);
  const [selectedId, setSelectedId] = useState<string>(gamingProducts[0]?.productId ?? 'prod-04');
  const [openFaqId, setOpenFaqId] = useState<string | null>(GAMING_FAQ_ITEMS[0]?.id ?? null);

  const activeProduct = useMemo(
    () => gamingProducts.find((item) => item.productId === selectedId) ?? gamingProducts[0] ?? null,
    [gamingProducts, selectedId],
  );

  const feeKobo = activeProduct
    ? Math.round((activeProduct.resellerSellingPriceKobo * DEFAULT_PLATFORM_FEE_BPS) / 10000)
    : 0;
  const grossMarginKobo = activeProduct
    ? activeProduct.resellerSellingPriceKobo - activeProduct.supplierCostKobo - feeKobo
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
                  Gaming credits and top-ups built for Pro storefronts
                </h1>

                <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                  Offer publisher-authorised digital game credits and sample top-up vouchers inside
                  your Pro reseller storefront—with clear compliance checks and transparent
                  per-order fee modelling.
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
                    to="/marketplace?category=Gaming%20products"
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
                  subscribers). Starter does not include gaming products. No free plan.
                </p>
              </div>

              {/* Status Card */}
              <div className="lg:col-span-5">
                <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 sm:p-7 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                        Catalogue &amp; Supplier Status
                      </p>
                      <h2 className="font-heading text-xl font-extrabold mt-1">
                        Demo Listings — Live Fulfilment Pending
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#FDE047] text-[11px] font-bold whitespace-nowrap">
                      Sandbox Only
                    </span>
                  </div>

                  <p className="text-sm text-[#D1D5DB] leading-relaxed">
                    Both gaming records in the catalogue—including the{' '}
                    <strong className="text-white">Call of Duty Mobile (CODM) CP Top-Up</strong>{' '}
                    entry—are <strong className="text-white">demonstration listings only</strong>.
                    Live denominations, wholesale rates, and fulfilment require an admin-approved
                    gaming supplier.
                  </p>

                  <div className="rounded-[12px] bg-white/5 border border-white/10 p-3.5 text-xs text-[#D1D5DB]">
                    Betting, casino, lottery, and gambling products are strictly prohibited across
                    HUSTLE HUB and rejected automatically by compliance checks.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Labelled Preview */}
        <section id="preview" className="scroll-mt-20 py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                  Labelled Product Preview
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
                  Compare the {gamingProducts.length} demo gaming records in our catalogue
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  Select a record below to inspect its sandbox supplier label, illustrative pricing,
                  and {PLATFORM_FEE_PERCENT}% platform fee breakdown.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-4 py-2 text-xs font-bold self-start lg:self-auto whitespace-nowrap">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demonstration Only — Not Live Top-Ups</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 space-y-3">
                {gamingProducts.map((item) => {
                  const active = item.productId === activeProduct?.productId;
                  return (
                    <button
                      key={item.productId}
                      type="button"
                      onClick={() => setSelectedId(item.productId)}
                      className={`w-full rounded-[18px] border p-5 text-left transition-colors cursor-pointer space-y-2.5 ${
                        active
                          ? 'bg-[#FEFCE8] border-[#0D0F12]'
                          : 'bg-white border-[#E5E5E0] hover:border-[#0D0F12]/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#0D0F12] text-[#FDE047]">
                          <Gamepad2 className="w-3 h-3" aria-hidden="true" />
                          <span>Demo · {item.productId}</span>
                        </span>
                        <span className="text-xs font-semibold text-[#525866]">
                          {item.accessTier}
                        </span>
                      </div>
                      <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                        {item.name}
                      </h3>
                      <p className="text-xs text-[#525866] leading-relaxed">{item.description}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E5E5E0]/80 text-xs">
                        <span className="text-[#525866]">{item.supplierDisplayName}</span>
                        <span className="font-heading font-extrabold text-[#0D0F12] tabular-nums">
                          {formatKoboNaira(item.suggestedSellingPriceKobo)} (demo)
                        </span>
                      </div>
                    </button>
                  );
                })}

                <div className="rounded-[14px] bg-white border border-[#E5E5E0] p-4 flex items-start gap-3 text-xs text-[#525866]">
                  <AlertTriangle className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong className="text-[#0D0F12]">Not every game is supported:</strong>{' '}
                    Titles such as Free Fire, PUBG Mobile, and Mobile Legends appear only in
                    illustrative landing copy or preview submissions—they are not active catalogue
                    products.
                  </p>
                </div>
              </div>

              {activeProduct && (
                <div className="lg:col-span-6 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 flex flex-col justify-between space-y-6">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E0]">
                      <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                        Listing Economics Preview
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12]">
                        Simulated
                      </span>
                    </div>

                    <dl className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Selected Listing</dt>
                        <dd className="font-semibold text-[#0D0F12] text-right">
                          {activeProduct.name}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Fulfilment Status</dt>
                        <dd className="font-semibold text-[#0D0F12]">
                          {activeProduct.estimatedFulfilmentTime} (pending live supplier)
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Demo Wholesale Cost</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          {formatKoboNaira(activeProduct.supplierCostKobo)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Illustrative Selling Price</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          {formatKoboNaira(activeProduct.resellerSellingPriceKobo)}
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
                    Values above reflect sandbox catalogue sample figures only. Payment gateway
                    fees are modelled separately. Customers are never charged an extra{' '}
                    {PLATFORM_FEE_PERCENT}% surcharge.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Compliance & Safeguards */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Zero Gambling / Betting
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Sportsbooks, casinos, lotteries, betting wallets, and gambling credits are strictly
                blocked by automated compliance validation and our draft{' '}
                <Link to="/acceptable-use" className="text-[#0D0F12] font-semibold underline">
                  Acceptable Use Policy
                </Link>
                .
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Pro-Only Entitlements
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Gaming products are gated behind an active Pro subscription on the server. Starter
                resellers can inspect the category but must upgrade to Pro before listing gaming
                items.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Verify Player Details
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Once live top-ups launch, credits successfully applied to a player ID or redeemed
                PINs are generally irreversible. Accurate region and account details are essential.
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
                Gaming products questions answered
              </h2>
            </div>

            <div className="space-y-3">
              {GAMING_FAQ_ITEMS.map((item) => {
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
