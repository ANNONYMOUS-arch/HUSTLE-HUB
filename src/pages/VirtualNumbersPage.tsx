import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Globe2,
  Info,
  MessageSquare,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import { VIRTUAL_NUMBERS_FAQ_ITEMS } from '../data/servicePagesContent';
import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PLAN_DEFINITIONS,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
} from '../data/pricing';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog';
import {
  VIRTUAL_NUMBER_SERVICES,
  buildVirtualNumberDirectoryList,
  resolveCountryAvailabilitySummary,
  type VirtualNumberAvailabilityStatus,
  type VirtualNumberServiceCode,
} from '../lib/virtualNumbers';
import { Link, useRouter } from '../lib/RouterContext';

const PLATFORM_FEE_PERCENT = DEFAULT_PLATFORM_FEE_BPS / 100;

function formatKoboNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function availabilityBadge(status: VirtualNumberAvailabilityStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'available':
      return {
        label: 'Demo Corridor',
        className: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
      };
    case 'temporarily_unavailable':
      return {
        label: 'Temporarily Unavailable (Demo)',
        className: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
      };
    case 'unsupported':
      return {
        label: 'Unsupported (Demo)',
        className: 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]',
      };
    case 'supplier_integration_pending':
    default:
      return {
        label: 'Pending Live Supplier',
        className: 'bg-[#F8F8F6] text-[#525866] border-[#E5E5E0]',
      };
  }
}

export function VirtualNumbersPage() {
  const { navigate } = useRouter();
  const [selectedIso, setSelectedIso] = useState<string>('NG');
  const [selectedServiceCode, setSelectedServiceCode] =
    useState<VirtualNumberServiceCode>('whatsapp_business');
  const [simStep, setSimStep] = useState<'idle' | 'allocated' | 'otp_received'>('idle');
  const [openFaqId, setOpenFaqId] = useState<string | null>(VIRTUAL_NUMBERS_FAQ_ITEMS[0]?.id ?? null);

  const directory = useMemo(
    () => buildVirtualNumberDirectoryList({ includeSupplierCostForReseller: false }),
    [],
  );

  const directoryStats = useMemo(() => {
    const totalCountries = directory.length;
    const demoCorridors = directory.filter((item) => item.isDemoSeedCorridor);
    const pendingCountries = directory.filter(
      (item) => item.overallAvailability === 'supplier_integration_pending',
    );
    const regionCounts = new Map<string, number>();
    for (const item of directory) {
      regionCounts.set(item.region, (regionCounts.get(item.region) ?? 0) + 1);
    }
    return {
      totalCountries,
      demoCorridors,
      demoCorridorCount: demoCorridors.length,
      pendingCount: pendingCountries.length,
      regionSummary: Array.from(regionCounts.entries()),
    };
  }, [directory]);

  const selectedSummary = useMemo(
    () =>
      resolveCountryAvailabilitySummary({
        isoCode: selectedIso,
        planId: 'starter',
        includeSupplierCostForReseller: false,
      }),
    [selectedIso],
  );

  const selectedService = useMemo(
    () =>
      selectedSummary?.services.find((svc) => svc.serviceCode === selectedServiceCode) ??
      selectedSummary?.services[0] ??
      null,
    [selectedSummary, selectedServiceCode],
  );

  const starterIntro = calculateIntroMonthlyPricing('starter');
  const proIntro = calculateIntroMonthlyPricing('pro');
  const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
  const starterYearly = calculatePlanPricing('starter', 'yearly');
  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  const proYearly = calculatePlanPricing('pro', 'yearly');

  const demoPreviewNumber = selectedSummary
    ? `${selectedSummary.country.dialCode} ••• ••• 0149`
    : '+234 ••• ••• 0149';

  const handleSelectCountry = (iso: string) => {
    setSelectedIso(iso);
    setSimStep('idle');
  };

  const handleSelectService = (code: VirtualNumberServiceCode) => {
    setSelectedServiceCode(code);
    setSimStep('idle');
  };

  const canSimulateAllocation = selectedService?.availabilityStatus === 'available';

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
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Included on Starter &amp; Pro</span>
                </div>

                <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-[1.08]">
                  Offer virtual numbers through your branded reseller storefront
                </h1>

                <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                  Give customers a clear way to browse authorised virtual number corridors, check
                  supported service types, and place orders directly from your store—backed by a
                  structured country directory designed for transparent availability.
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
                    to="/marketplace?tab=virtual-numbers"
                    rel="nofollow"
                    className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#0D0F12] hover:underline px-2 py-2 whitespace-nowrap"
                  >
                    <span>Open Marketplace Demo</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <p className="text-xs text-[#525866] leading-relaxed">
                  Starts at{' '}
                  <strong className="text-[#0D0F12]">
                    {formatNairaCurrency(PLAN_DEFINITIONS.starter.monthlyPriceNaira)}/month
                  </strong>{' '}
                  on Starter ({starterIntro.formattedFirstMonthTotal} first month for eligible new
                  subscribers). No free plan.
                </p>
              </div>

              {/* Directory Snapshot Card */}
              <div className="lg:col-span-5">
                <div className="rounded-[20px] bg-[#0D0F12] text-white p-6 sm:p-7 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                        Current Supplier Status
                      </p>
                      <h2 className="font-heading text-xl font-extrabold mt-1">
                        Sandbox Demonstration Only
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#FDE047] text-[11px] font-bold whitespace-nowrap">
                      Demo Adapter
                    </span>
                  </div>

                  <p className="text-sm text-[#D1D5DB] leading-relaxed">
                    Virtual numbers currently run on a simulated sandbox adapter. Real telephone
                    numbers are <strong className="text-white">not provisioned live</strong> and no
                    live charges apply until an approved supplier integration is activated.
                  </p>

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div className="rounded-[14px] bg-white/5 border border-white/10 p-3.5">
                      <p className="font-heading text-2xl font-extrabold text-white tabular-nums">
                        {directoryStats.totalCountries}
                      </p>
                      <p className="text-[11px] text-[#A1A7B3] mt-0.5 leading-snug">
                        Countries in directory
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-[#FDE047]/15 border border-[#FDE047]/40 p-3.5">
                      <p className="font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                        {directoryStats.demoCorridorCount}
                      </p>
                      <p className="text-[11px] text-[#FDE047] mt-0.5 leading-snug">
                        Demo seed corridors
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-white/5 border border-white/10 p-3.5">
                      <p className="font-heading text-2xl font-extrabold text-white tabular-nums">
                        {directoryStats.pendingCount}
                      </p>
                      <p className="text-[11px] text-[#A1A7B3] mt-0.5 leading-snug">
                        Pending integration
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Demonstration Preview */}
        <section id="preview" className="scroll-mt-20 py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                  Interactive Product Preview
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
                  Preview country selection &amp; verification-code flow
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  Explore how the 10 seeded sandbox corridors display service-level status (available
                  for demo, temporarily unavailable, or unsupported). This preview runs locally and
                  does not allocate a real phone number or receive real SMS messages.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-[#FDE047] px-4 py-2 text-xs font-bold self-start lg:self-auto whitespace-nowrap">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demonstration Only — Simulated OTP</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Controls */}
              <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-6">
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#525866]">
                    1. Select a Seeded Demo Corridor ({directoryStats.demoCorridorCount} Countries)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {directoryStats.demoCorridors.map((country) => {
                      const active = country.isoCode === selectedIso;
                      return (
                        <button
                          key={country.isoCode}
                          type="button"
                          onClick={() => handleSelectCountry(country.isoCode)}
                          className={`rounded-[12px] border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                              : 'bg-[#F8F8F6] text-[#0D0F12] border-[#E5E5E0] hover:border-[#0D0F12]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-sm font-bold">
                            <span aria-hidden="true">{country.flag}</span>
                            <span>{country.isoCode}</span>
                          </div>
                          <p
                            className={`text-[11px] truncate mt-0.5 ${
                              active ? 'text-[#D1D5DB]' : 'text-[#525866]'
                            }`}
                          >
                            {country.countryName}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#525866]">
                    2. Choose a Service Type
                  </label>
                  <div className="space-y-2.5">
                    {selectedSummary?.services.map((svc) => {
                      const active = svc.serviceCode === selectedService?.serviceCode;
                      const badge = availabilityBadge(svc.availabilityStatus);
                      return (
                        <button
                          key={svc.serviceCode}
                          type="button"
                          onClick={() => handleSelectService(svc.serviceCode)}
                          className={`w-full rounded-[14px] border p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#FEFCE8] border-[#0D0F12]'
                              : 'bg-[#F8F8F6] border-[#E5E5E0] hover:border-[#0D0F12]/60'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-heading text-sm font-bold text-[#0D0F12]">
                                {svc.serviceLabel}
                              </span>
                              <span className="text-[11px] font-medium text-[#525866]">
                                ({svc.numberTypeLabel})
                              </span>
                            </div>
                            <p className="text-xs text-[#525866]">{svc.statusReason}</p>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                            <span
                              className={`px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                            {svc.pricing && (
                              <span className="text-xs font-bold text-[#0D0F12] tabular-nums">
                                {formatKoboNaira(svc.pricing.resellerSellingPriceKobo)}{' '}
                                <span className="font-normal text-[#525866]">(demo)</span>
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Simulated Verification Flow */}
              <div className="lg:col-span-5 rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E5E5E0]">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                      <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                        Simulated Verification Flow
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F8F8F6] border border-[#E5E5E0] text-[#525866]">
                      Demo
                    </span>
                  </div>

                  {selectedSummary && selectedService && (
                    <div className="space-y-4">
                      <div className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#525866]">Selected Country</span>
                          <span className="font-semibold text-[#0D0F12]">
                            {selectedSummary.country.flag} {selectedSummary.country.countryName} (
                            {selectedSummary.country.dialCode})
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#525866]">Service</span>
                          <span className="font-semibold text-[#0D0F12] text-right">
                            {selectedService.serviceLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#525866]">Number Type</span>
                          <span className="font-semibold text-[#0D0F12]">
                            {selectedService.numberTypeLabel}
                          </span>
                        </div>
                        {selectedService.pricing && (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E5E0]">
                            <span className="text-[#525866]">Illustrative Store Price</span>
                            <span className="font-heading font-extrabold text-[#0D0F12] tabular-nums">
                              {formatKoboNaira(selectedService.pricing.resellerSellingPriceKobo)}
                            </span>
                          </div>
                        )}
                      </div>

                      {!canSimulateAllocation ? (
                        <div className="rounded-[14px] bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-3 text-xs text-[#991B1B]">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <p className="leading-relaxed">
                            This country and service combination is currently marked{' '}
                            <strong>{availabilityBadge(selectedService.availabilityStatus).label}</strong>{' '}
                            in the sandbox matrix. Choose another service or corridor to preview the
                            simulated flow.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-[14px] border border-[#E5E5E0] p-4 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                              Step 1 — Masked Demo Number
                            </p>
                            <p className="font-mono text-sm font-bold text-[#0D0F12]">
                              {simStep === 'idle' ? 'Click below to simulate assignment' : demoPreviewNumber}
                            </p>
                          </div>

                          <div className="rounded-[14px] border border-[#E5E5E0] p-4 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                              Step 2 — Sample Inbound Code
                            </p>
                            {simStep === 'otp_received' ? (
                              <div className="space-y-1">
                                <p className="font-mono text-xl font-extrabold tracking-widest text-[#0D0F12]">
                                  482-910
                                </p>
                                <p className="text-[11px] text-[#525866]">
                                  Simulated example code only — no SMS was sent or received.
                                </p>
                              </div>
                            ) : (
                              <p className="text-xs text-[#525866]">
                                {simStep === 'allocated'
                                  ? 'Waiting to simulate inbound OTP message...'
                                  : 'Pending simulated number assignment.'}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2.5">
                            {simStep === 'idle' && (
                              <button
                                type="button"
                                onClick={() => setSimStep('allocated')}
                                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-xs font-bold cursor-pointer"
                              >
                                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Simulate Allocation</span>
                              </button>
                            )}
                            {simStep === 'allocated' && (
                              <button
                                type="button"
                                onClick={() => setSimStep('otp_received')}
                                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-5 py-2.5 text-xs font-bold cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Simulate Code Arrival</span>
                              </button>
                            )}
                            {simStep !== 'idle' && (
                              <button
                                type="button"
                                onClick={() => setSimStep('idle')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-4 py-2.5 text-xs font-semibold cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[#525866] leading-relaxed pt-4 border-t border-[#E5E5E0]">
                  <strong className="text-[#0D0F12]">Important:</strong> Acceptance by any
                  third-party app or website is never guaranteed. Third-party platforms control
                  their own verification rules.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Supported Use Cases */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                Service Categories
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
                Five structured virtual number use cases
              </h2>
              <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                Every corridor in the HUSTLE HUB directory maps against five commercial service
                types so resellers and buyers see availability per service—not just a generic
                country list.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {VIRTUAL_NUMBER_SERVICES.map((service) => (
                <article
                  key={service.serviceCode}
                  className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-3"
                >
                  <div className="inline-flex items-center px-2.5 py-1 rounded-full bg-white border border-[#E5E5E0] text-[11px] font-bold text-[#0D0F12] uppercase tracking-wider">
                    {service.defaultNumberType.replace('_', ' ')}
                  </div>
                  <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                    {service.label}
                  </h3>
                  <p className="text-sm text-[#525866] leading-relaxed">{service.description}</p>
                </article>
              ))}
              <article className="rounded-[18px] bg-[#FEFCE8] border border-[#FDE047] p-6 space-y-3">
                <div className="w-9 h-9 rounded-[10px] bg-[#0D0F12] text-[#FDE047] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                  No Third-Party Guarantee
                </h3>
                <p className="text-sm text-[#525866] leading-relaxed">
                  HUSTLE HUB does not guarantee that any virtual number will be accepted by a
                  specific third-party app, messaging platform, bank, or online service. All use
                  must be lawful and comply with our draft{' '}
                  <Link to="/acceptable-use" className="text-[#0D0F12] font-semibold underline">
                    Acceptable Use Policy
                  </Link>
                  .
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Country Directory & Pricing Transparency */}
        <section className="py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#525866]">
                  <Globe2 className="w-4 h-4" aria-hidden="true" />
                  <span>Directory Coverage &amp; Pricing Model</span>
                </div>
                <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                  Transparent status across {directoryStats.totalCountries} directory countries
                </h2>
                <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
                  Rather than claiming all {directoryStats.totalCountries} countries are live,
                  HUSTLE HUB distinguishes between seeded demonstration corridors and countries that
                  still await approved supplier connections. Pricing is shown only for available
                  corridors—never invented for pending regions.
                </p>

                <ul className="space-y-2.5 text-sm text-[#0D0F12]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>{directoryStats.demoCorridorCount} seeded demo corridors</strong> with
                      mixed statuses (available for demo, temporarily unavailable, and unsupported).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>{directoryStats.pendingCount} countries pending integration</strong>{' '}
                      with supplier prices set to unavailable until verified live feeds are active.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>{PLATFORM_FEE_PERCENT}% platform fee</strong> is deducted from the
                      reseller’s selling price on completed orders—not added as an extra customer
                      surcharge.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6 rounded-[20px] bg-white border border-[#E5E5E0] p-6 space-y-5">
                <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                  Regional directory breakdown
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {directoryStats.regionSummary.map(([region, count]) => (
                    <div
                      key={region}
                      className="rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] p-3.5"
                    >
                      <p className="text-xs font-semibold text-[#525866]">{region}</p>
                      <p className="font-heading text-xl font-extrabold text-[#0D0F12] tabular-nums mt-0.5">
                        {count}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[#525866] leading-relaxed">
                  Region totals reflect ISO reference entries inside HUSTLE HUB’s country directory.
                  They do not indicate live telecom availability.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Starter & Pro Inclusion */}
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                Plan Eligibility
              </p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Included on both Starter and Pro
              </h2>
              <p className="text-sm sm:text-base text-[#525866]">
                Eligible new monthly subscribers receive {INTRO_MONTHLY_DISCOUNT_PERCENT}% off their
                first month only. Quarterly saves 10%; yearly provides 2 months free. No free plan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-[20px] bg-[#F8F8F6] border border-[#E5E5E0] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-xl font-extrabold text-[#0D0F12]">Starter</h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[11px] font-bold text-[#0D0F12]">
                    Includes Virtual Numbers
                  </span>
                </div>
                <p className="font-heading text-3xl font-extrabold text-[#0D0F12] tabular-nums">
                  {formatNairaCurrency(PLAN_DEFINITIONS.starter.monthlyPriceNaira)}
                  <span className="text-sm font-medium text-[#525866]">/month</span>
                </p>
                <p className="text-xs text-[#525866] leading-relaxed">
                  First month intro: <strong className="text-[#0D0F12]">{starterIntro.formattedFirstMonthTotal}</strong>{' '}
                  (new monthly subscribers only). Quarterly: {starterQuarterly.formattedTotal}.
                  Yearly: {starterYearly.formattedTotal}.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/signup?plan=starter')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <span>Start on Starter</span>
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
                  First month intro: <strong className="text-white">{proIntro.formattedFirstMonthTotal}</strong>{' '}
                  (new monthly subscribers only). Quarterly: {proQuarterly.formattedTotal}. Yearly:{' '}
                  {proYearly.formattedTotal}.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/signup?plan=pro')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <span>Start on Pro</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="text-center">
              <Link to="/pricing" className="text-sm font-semibold text-[#0D0F12] hover:underline">
                Compare Starter and Pro in full →
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-14 lg:py-20 bg-[#F8F8F6] border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">FAQs</p>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Virtual numbers questions answered
              </h2>
            </div>

            <div className="space-y-3">
              {VIRTUAL_NUMBERS_FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-[16px] bg-white border border-[#E5E5E0] overflow-hidden"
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
                      <div className="px-5 pb-5 text-sm text-[#525866] leading-relaxed border-t border-[#E5E5E0]/60 pt-3">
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
        <section className="py-14 lg:py-18 bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
              Ready to explore your reseller storefront?
            </h2>
            <p className="text-sm sm:text-base text-[#525866] max-w-2xl mx-auto leading-relaxed">
              Create your sandbox account to test the storefront builder, review virtual number
              corridors, or browse mobile airtime and data.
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
                to="/airtime-data"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-6 py-3.5 text-sm font-semibold"
              >
                Explore Airtime &amp; Data
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
