import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Info,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  AIRTIME_DATA_FAQ_ITEMS,
  AIRTIME_PREVIEW_AIRTIME_AMOUNTS,
  AIRTIME_PREVIEW_DATA_SAMPLES,
  AIRTIME_PREVIEW_NETWORKS,
} from '../data/servicePagesContent';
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

export function AirtimeDataPage() {
  const { navigate } = useRouter();
  const [selectedNetworkId, setSelectedNetworkId] = useState<'mtn' | 'airtel' | 'glo' | '9mobile'>(
    'mtn',
  );
  const [previewKind, setPreviewKind] = useState<'airtime' | 'data'>('airtime');
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    AIRTIME_PREVIEW_AIRTIME_AMOUNTS[1].id,
  );
  const [recipientPhone, setRecipientPhone] = useState<string>('0803 000 0000');
  const [openFaqId, setOpenFaqId] = useState<string | null>(AIRTIME_DATA_FAQ_ITEMS[0]?.id ?? null);

  const activeNetwork = useMemo(
    () =>
      AIRTIME_PREVIEW_NETWORKS.find((network) => network.id === selectedNetworkId) ??
      AIRTIME_PREVIEW_NETWORKS[0],
    [selectedNetworkId],
  );

  const activeOptions =
    previewKind === 'airtime' ? AIRTIME_PREVIEW_AIRTIME_AMOUNTS : AIRTIME_PREVIEW_DATA_SAMPLES;

  const activeOption = useMemo(
    () => activeOptions.find((option) => option.id === selectedOptionId) ?? activeOptions[0],
    [activeOptions, selectedOptionId],
  );

  const samplePlatformFee = Math.round((activeOption.sampleAmountNaira * DEFAULT_PLATFORM_FEE_BPS) / 10000);

  const starterIntro = calculateIntroMonthlyPricing('starter');
  const proIntro = calculateIntroMonthlyPricing('pro');
  const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
  const starterYearly = calculatePlanPricing('starter', 'yearly');
  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  const proYearly = calculatePlanPricing('pro', 'yearly');

  const handleKindChange = (kind: 'airtime' | 'data') => {
    setPreviewKind(kind);
    const list = kind === 'airtime' ? AIRTIME_PREVIEW_AIRTIME_AMOUNTS : AIRTIME_PREVIEW_DATA_SAMPLES;
    setSelectedOptionId(list[0].id);
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12] flex flex-col">
      <MarketingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-white border-b border-[#E5E5E0] py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#FEFCE8] border border-[#FDE047] px-3.5 py-1.5 text-xs font-bold text-[#0D0F12]">
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Included on Starter &amp; Pro</span>
                </div>

                <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-[1.08]">
                  Resell airtime and data bundles from your own digital store
                </h1>

                <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                  Built for nationwide Nigerian digital commerce, subject to verified mobile network
                  and supplier coverage. Offer everyday prepaid airtime and data bundles alongside
                  your wider storefront catalogue without building a telecom backend from scratch.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/signup')}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Your Store</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-6 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    View Pricing Plans
                  </Link>
                  <Link
                    to="/dashboard"
                    rel="nofollow"
                    className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#0D0F12] hover:underline px-2 py-2 whitespace-nowrap"
                  >
                    <span>Go to Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <p className="text-xs text-[#525866] leading-relaxed">
                  Included on{' '}
                  <strong className="text-[#0D0F12]">
                    Starter ({formatNairaCurrency(PLAN_DEFINITIONS.starter.monthlyPriceNaira)}/mo)
                  </strong>{' '}
                  and{' '}
                  <strong className="text-[#0D0F12]">
                    Pro ({formatNairaCurrency(PLAN_DEFINITIONS.pro.monthlyPriceNaira)}/mo)
                  </strong>
                  . No free plan.
                </p>
              </div>

              {/* Status Banner Card */}
              <div className="lg:col-span-5">
                <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 sm:p-7 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                        Current Fulfilment Status
                      </p>
                      <h2 className="font-heading text-xl font-extrabold mt-1">
                        Pending Live Supplier Integration
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#FDE047] text-[11px] font-bold whitespace-nowrap">
                      Demo Only
                    </span>
                  </div>
                  <p className="text-sm text-[#D1D5DB] leading-relaxed">
                    Airtime and data fulfilment is currently in sandbox demonstration mode. No live
                    telecom/VTU supplier adapter is connected yet, and live network coverage, bundle
                    prices, delivery speeds, and discounts are{' '}
                    <strong className="text-white">not confirmed or active</strong>.
                  </p>
                  <div className="rounded-[12px] bg-white/5 border border-white/10 p-3.5 text-xs text-[#D1D5DB] leading-relaxed">
                    Target launch scope: Nationwide Nigeria, subject to verified carrier and
                    supplier agreements before live transactions begin.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Visual Preview */}
        <section id="preview" className="scroll-mt-20 py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                  Illustrative Storefront Preview
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
                  Preview the customer airtime &amp; data order summary
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  See how customers select a network, enter a Nigerian recipient number, and review
                  an order summary. Everything below is an illustrative local preview—no recharge is
                  submitted and no live carrier quote is returned.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-4 py-2 text-xs font-bold self-start lg:self-auto whitespace-nowrap">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demonstration Preview — Simulated</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Selection Controls */}
              <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-6">
                <div className="space-y-3">
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#525866]">
                    1. Select Network (Illustrative Demo Labels)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {AIRTIME_PREVIEW_NETWORKS.map((network) => {
                      const active = network.id === selectedNetworkId;
                      return (
                        <button
                          key={network.id}
                          type="button"
                          onClick={() => setSelectedNetworkId(network.id)}
                          className={`rounded-[12px] border px-3 py-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                              : 'bg-[#F8F8F6] text-[#0D0F12] border-[#E5E5E0] hover:border-[#0D0F12]'
                          }`}
                        >
                          <p className="font-heading text-sm font-bold">{network.name}</p>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              active ? 'text-[#D1D5DB]' : 'text-[#525866]'
                            }`}
                          >
                            {network.prefixHint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#525866]">
                    {activeNetwork.statusLabel}. Network availability will be verified upon live
                    supplier onboarding.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="preview-recipient-phone"
                    className="block text-xs font-bold uppercase tracking-wider text-[#525866]"
                  >
                    2. Recipient Number (Local Preview Only)
                  </label>
                  <input
                    id="preview-recipient-phone"
                    type="tel"
                    value={recipientPhone}
                    onChange={(event) => setRecipientPhone(event.target.value)}
                    placeholder="0803 000 0000"
                    className="w-full rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] focus:border-[#0D0F12] focus:outline-none px-4 py-3 text-sm font-medium text-[#0D0F12]"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                      3. Choose Illustrative Amount or Bundle
                    </span>
                    <div className="inline-flex items-center p-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0]">
                      <button
                        type="button"
                        onClick={() => handleKindChange('airtime')}
                        className={`px-3.5 py-1 text-xs font-semibold rounded-full cursor-pointer ${
                          previewKind === 'airtime'
                            ? 'bg-[#0D0F12] text-white'
                            : 'text-[#525866] hover:text-[#0D0F12]'
                        }`}
                      >
                        Airtime
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKindChange('data')}
                        className={`px-3.5 py-1 text-xs font-semibold rounded-full cursor-pointer ${
                          previewKind === 'data'
                            ? 'bg-[#0D0F12] text-white'
                            : 'text-[#525866] hover:text-[#0D0F12]'
                        }`}
                      >
                        Data Bundle
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeOptions.map((option) => {
                      const active = option.id === activeOption.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setSelectedOptionId(option.id)}
                          className={`rounded-[14px] border p-4 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#FEFCE8] border-[#0D0F12]'
                              : 'bg-[#F8F8F6] border-[#E5E5E0] hover:border-[#0D0F12]/60'
                          }`}
                        >
                          <p className="font-heading text-sm font-bold text-[#0D0F12]">
                            {option.label}
                          </p>
                          <p className="text-lg font-extrabold text-[#0D0F12] tabular-nums mt-1">
                            {formatNairaCurrency(option.sampleAmountNaira)}
                          </p>
                          <p className="text-[11px] text-[#525866] mt-1">{option.note}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Simulated Order Summary */}
              <div className="lg:col-span-5 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-5">
                  <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E0]">
                    <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                      Order Summary Preview
                    </h3>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12]">
                      Simulated
                    </span>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#525866]">Network</dt>
                      <dd className="font-semibold text-[#0D0F12]">{activeNetwork.name}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#525866]">Service</dt>
                      <dd className="font-semibold text-[#0D0F12] capitalize">{previewKind}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#525866]">Recipient</dt>
                      <dd className="font-mono font-semibold text-[#0D0F12]">
                        {recipientPhone.trim() || 'Not entered'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#525866]">Selected Item</dt>
                      <dd className="font-semibold text-[#0D0F12] text-right">{activeOption.label}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E5E0]">
                      <dt className="font-semibold text-[#0D0F12]">Illustrative Customer Total</dt>
                      <dd className="font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums">
                        {formatNairaCurrency(activeOption.sampleAmountNaira)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#525866]">
                      <dt>Platform fee ({PLATFORM_FEE_PERCENT}%, deducted from reseller price)</dt>
                      <dd className="font-semibold tabular-nums">
                        {formatNairaCurrency(samplePlatformFee)}
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5 text-xs text-[#525866] leading-relaxed">
                    <strong className="text-[#0D0F12]">Simulated Preview — No Recharge Sent:</strong>{' '}
                    Live airtime and data fulfilment is awaiting approved supplier integration.
                    Customers are not charged an extra {PLATFORM_FEE_PERCENT}% surcharge; it is
                    deducted from the reseller’s selling price.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <span>Open Your Storefront</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Service Explanations */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">Prepaid Airtime</h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Everyday mobile credit top-ups sold through your branded storefront link. Supported
                networks, denominations, and pricing depend on verified supplier feeds once live
                fulfilment activates.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FDE047] flex items-center justify-center text-[#0D0F12]">
                <Wifi className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">Data Bundles</h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Prepaid mobile data plans for customers across Nigeria, subject to carrier and
                supplier availability. Your dashboard keeps order tracking and margin rules in one
                place alongside other digital categories.
              </p>
            </article>

            <article className="rounded-[18px] bg-[#FEFCE8] border border-[#FDE047] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#0D0F12] flex items-center justify-center text-[#FDE047]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                Clear Fee Structure
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                A <strong className="text-[#0D0F12]">{PLATFORM_FEE_PERCENT}% platform fee</strong>{' '}
                is deducted from the reseller’s selling price on completed orders—never added as a
                separate surcharge on top of your customer’s checkout total.
              </p>
            </article>
          </div>
        </section>

        {/* Starter & Pro Eligibility */}
        <section className="py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                Plan Eligibility
              </p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Available on Starter and Pro
              </h2>
              <p className="text-sm sm:text-base text-[#525866]">
                Eligible new monthly subscribers receive {INTRO_MONTHLY_DISCOUNT_PERCENT}% off their
                first month only. Quarterly saves 10%; yearly gives 2 months free. No free plan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-xl font-extrabold text-[#0D0F12]">Starter</h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[11px] font-bold text-[#0D0F12]">
                    <Check className="w-3 h-3" aria-hidden="true" />
                    Airtime &amp; Data
                  </span>
                </div>
                <p className="font-heading text-3xl font-extrabold text-[#0D0F12] tabular-nums">
                  {formatNairaCurrency(PLAN_DEFINITIONS.starter.monthlyPriceNaira)}
                  <span className="text-sm font-medium text-[#525866]">/month</span>
                </p>
                <p className="text-xs text-[#525866] leading-relaxed">
                  First month intro:{' '}
                  <strong className="text-[#0D0F12]">{starterIntro.formattedFirstMonthTotal}</strong>{' '}
                  (new monthly subscribers only). Quarterly: {starterQuarterly.formattedTotal}.
                  Yearly: {starterYearly.formattedTotal}.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/signup?plan=starter')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <span>Open Starter Store</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-xl font-extrabold">Pro</h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#FDE047] text-[11px] font-bold text-[#0D0F12]">
                    Full Catalogue + Profit Engine
                  </span>
                </div>
                <p className="font-heading text-3xl font-extrabold text-[#FDE047] tabular-nums">
                  {formatNairaCurrency(PLAN_DEFINITIONS.pro.monthlyPriceNaira)}
                  <span className="text-sm font-medium text-[#D1D5DB]">/month</span>
                </p>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">
                  First month intro:{' '}
                  <strong className="text-white">{proIntro.formattedFirstMonthTotal}</strong> (new
                  monthly subscribers only). Quarterly: {proQuarterly.formattedTotal}. Yearly:{' '}
                  {proYearly.formattedTotal}.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/signup?plan=pro')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <span>Open Pro Store</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">FAQs</p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Airtime &amp; data questions answered
              </h2>
            </div>

            <div className="space-y-3">
              {AIRTIME_DATA_FAQ_ITEMS.map((item) => {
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

        {/* Bottom CTA */}
        <section className="py-14 lg:py-18 bg-[#F8F8F6]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
              Start preparing your digital storefront
            </h2>
            <p className="text-sm sm:text-base text-[#525866] max-w-2xl mx-auto leading-relaxed">
              Sign up to preview your reseller dashboard, explore pricing tiers, or compare virtual
              numbers alongside airtime and data.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold cursor-pointer"
              >
                <span>Open Your Store</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link
                to="/virtual-numbers"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-6 py-3.5 text-sm font-semibold"
              >
                Explore Virtual Numbers
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
