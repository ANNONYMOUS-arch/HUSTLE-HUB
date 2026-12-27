import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Gift,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  GIFT_CARDS_FAQ_ITEMS,
  getGiftCardDemoProducts,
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

export function GiftCardsPage() {
  const { navigate } = useRouter();
  const giftCardProducts = useMemo(() => getGiftCardDemoProducts(), []);
  const activeDemo = giftCardProducts[0] ?? null;
  const defaultRetailNaira = activeDemo
    ? Math.round(activeDemo.resellerSellingPriceKobo / 100)
    : 39500;
  const demoWholesaleNaira = activeDemo
    ? Math.round(activeDemo.supplierCostKobo / 100)
    : 34500;

  const [sampleSellNaira, setSampleSellNaira] = useState<number>(defaultRetailNaira);
  const [openFaqId, setOpenFaqId] = useState<string | null>(GIFT_CARDS_FAQ_ITEMS[0]?.id ?? null);

  const safeSell = Number.isFinite(sampleSellNaira) ? Math.max(0, sampleSellNaira) : 0;
  const sampleFeeNaira = Math.round((safeSell * DEFAULT_PLATFORM_FEE_BPS) / 10000);
  const sampleGrossMarginBeforeGateway = safeSell - demoWholesaleNaira - sampleFeeNaira;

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
                  Prepare digital gift cards for your Pro reseller storefront
                </h1>

                <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                  Digital gift cards are part of the HUSTLE HUB Pro catalogue, designed to help
                  resellers list authorised digital vouchers with clear redemption notes and
                  transparent margin modelling once approved distributors are connected.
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
                    to="/marketplace?category=Digital%20gift%20cards"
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
                  subscribers). Starter ({formatNairaCurrency(PLAN_DEFINITIONS.starter.monthlyPriceNaira)}/month)
                  does not include gift cards. No free plan.
                </p>
              </div>

              {/* Status Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 sm:p-7 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                        Catalogue &amp; Supplier Status
                      </p>
                      <h2 className="font-heading text-xl font-extrabold mt-1">
                        Sandbox Demo — Pending Live Suppliers
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#FDE047] text-[11px] font-bold whitespace-nowrap">
                      Demo Data
                    </span>
                  </div>

                  <p className="text-sm text-[#D1D5DB] leading-relaxed">
                    Digital gift card fulfilment is <strong className="text-white">not live yet</strong>.
                    Live stock levels, fixed delivery times, extra denominations, and redemption
                    guarantees are not offered while distributor integrations remain pending.
                  </p>

                  <div className="rounded-[12px] bg-white/5 border border-white/10 p-3.5 text-xs text-[#D1D5DB] space-y-1.5">
                    <p className="font-semibold text-white">Verified sandbox catalogue count:</p>
                    <p>
                      <strong className="text-[#FDE047]">{giftCardProducts.length}</strong> demo
                      gift card record currently listed (`CloudPlay $25 Digital Gift Card`).
                    </p>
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
                  Actual sandbox catalogue listing &amp; fee preview
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  Only the gift card record present in the current catalogue is displayed below.
                  Adjust the illustrative selling price to see how the {PLATFORM_FEE_PERCENT}%
                  platform fee is deducted from the reseller’s selling price—not added as an extra
                  customer surcharge.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-4 py-2 text-xs font-bold self-start lg:self-auto whitespace-nowrap">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demonstration Preview — Not Live Stock</span>
              </div>
            </div>

            {activeDemo && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-6">
                  <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5E5E0]">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center shrink-0">
                        <Gift className="w-6 h-6 text-[#0D0F12]" aria-hidden="true" />
                      </div>
                      <div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[11px] font-bold text-[#0D0F12]">
                          Sandbox Demo Record · {activeDemo.productId}
                        </span>
                        <h3 className="font-heading text-xl font-extrabold text-[#0D0F12] mt-2">
                          {activeDemo.name}
                        </h3>
                        <p className="text-sm text-[#525866] mt-1">{activeDemo.description}</p>
                      </div>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5">
                      <dt className="text-xs text-[#525866]">Demo Supplier Label</dt>
                      <dd className="font-semibold text-[#0D0F12] mt-0.5">
                        {activeDemo.supplierDisplayName}
                      </dd>
                    </div>
                    <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5">
                      <dt className="text-xs text-[#525866]">Access Tier</dt>
                      <dd className="font-semibold text-[#0D0F12] mt-0.5">{activeDemo.accessTier}</dd>
                    </div>
                    <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5">
                      <dt className="text-xs text-[#525866]">Illustrative Wholesale Cost</dt>
                      <dd className="font-heading font-extrabold text-[#0D0F12] tabular-nums mt-0.5">
                        {formatKoboNaira(activeDemo.supplierCostKobo)} (demo)
                      </dd>
                    </div>
                    <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5">
                      <dt className="text-xs text-[#525866]">Illustrative Suggested Retail</dt>
                      <dd className="font-heading font-extrabold text-[#0D0F12] tabular-nums mt-0.5">
                        {formatKoboNaira(activeDemo.suggestedSellingPriceKobo)} (demo)
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] p-4 flex items-start gap-3 text-xs text-[#0D0F12]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      <strong>Regional &amp; brand notice:</strong> Storefront preview mockups also
                      show a CloudPlay $50 sample, and landing copy references Steam, PlayStation,
                      and Roblox as illustrative examples only. None of those additional brands or
                      denominations are active, supplier-backed listings today.
                    </p>
                  </div>
                </div>

                {/* Fee & Margin Simulation */}
                <div className="lg:col-span-5 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 flex flex-col justify-between space-y-6">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E0]">
                      <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                        Illustrative Reseller Fee Preview
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F8F8F6] border border-[#E5E5E0] text-[#525866]">
                        Demo
                      </span>
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor="gift-card-sell-price"
                        className="block text-xs font-bold uppercase tracking-wider text-[#525866]"
                      >
                        Your Illustrative Selling Price (NGN)
                      </label>
                      <input
                        id="gift-card-sell-price"
                        type="number"
                        min={0}
                        step={500}
                        value={sampleSellNaira}
                        onChange={(event) => setSampleSellNaira(Number(event.target.value))}
                        className="w-full rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] focus:border-[#0D0F12] focus:outline-none px-4 py-3 text-sm font-bold tabular-nums text-[#0D0F12]"
                      />
                    </div>

                    <dl className="space-y-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Customer pays</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          {formatNairaCurrency(safeSell)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">Demo wholesale cost</dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          -{formatNairaCurrency(demoWholesaleNaira)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#525866]">
                          Platform fee ({PLATFORM_FEE_PERCENT}%, deducted from selling price)
                        </dt>
                        <dd className="font-semibold text-[#0D0F12] tabular-nums">
                          -{formatNairaCurrency(sampleFeeNaira)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E5E0]">
                        <dt className="font-semibold text-[#0D0F12]">
                          Illustrative margin (before gateway fee)
                        </dt>
                        <dd
                          className={`font-heading text-lg font-extrabold tabular-nums ${
                            sampleGrossMarginBeforeGateway >= 0 ? 'text-[#065F46]' : 'text-[#991B1B]'
                          }`}
                        >
                          {formatNairaCurrency(sampleGrossMarginBeforeGateway)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <p className="text-[11px] text-[#525866] leading-relaxed pt-4 border-t border-[#E5E5E0]">
                    Payment gateway fees are estimated separately inside the authenticated checkout
                    and Smart Profit Engine. Simulated demo values only — not live quotes.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Restrictions & Compliance */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Redemption Restrictions
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Digital gift vouchers are typically locked to the issuer’s country, currency, or
                account region. HUSTLE HUB does not make blanket redemption guarantees before
                verified supplier terms are attached to live listings.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Backend Pro Gating
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Digital gift cards are restricted to active Pro subscribers. Entitlement checks are
                enforced server-side so Starter workspaces can preview the category but cannot list
                or sell Pro-only products.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                Authorised Sources Only
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Stolen, carded, cracked, or unauthorised voucher codes are prohibited under our draft{' '}
                <Link to="/acceptable-use" className="text-[#0D0F12] font-semibold underline">
                  Acceptable Use Policy
                </Link>
                . Live listings require admin-approved supplier onboarding.
              </p>
            </article>
          </div>
        </section>

        {/* Pro Pricing Summary */}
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
                Digital gift card questions answered
              </h2>
            </div>

            <div className="space-y-3">
              {GIFT_CARDS_FAQ_ITEMS.map((item) => {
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
