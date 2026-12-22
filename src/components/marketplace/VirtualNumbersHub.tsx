import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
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
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import { formatKoboAsNaira } from '../../lib/payments';
import { useRouter } from '../../lib/RouterContext';
import type {
  CountryAvailabilitySummary,
  VirtualNumberAvailabilityStatus,
  VirtualNumberCountryDirectoryItem,
  VirtualNumberOptionPricingBreakdown,
  VirtualNumberServiceCode,
  VirtualNumberServiceOptionView,
  VirtualNumberType,
} from '../../lib/virtualNumbers';
import { VIRTUAL_NUMBER_TYPE_LABELS } from '../../lib/virtualNumbers';
import { VIRTUAL_NUMBER_REGIONS } from '../../data/virtualNumberCountries';

interface CountriesApiResponse {
  eligibleForVirtualNumbers: boolean;
  effectivePlan: 'starter' | 'pro';
  entitlementStatus: string;
  totalSupportedDirectoryCountries: number;
  items: VirtualNumberCountryDirectoryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface CountryAvailabilityApiResponse {
  eligibleForVirtualNumbers: boolean;
  effectivePlan: 'starter' | 'pro';
  environment: string;
  liveSupplierConnected: boolean;
  summary: CountryAvailabilitySummary;
}

interface AvailabilityCheckResponse {
  verified: boolean;
  eligiblePlan: 'starter' | 'pro';
  available: boolean;
  availabilityStatus: VirtualNumberAvailabilityStatus;
  isoCode: string;
  countryName: string;
  dialCode: string;
  serviceCode: VirtualNumberServiceCode;
  serviceLabel: string;
  numberType: VirtualNumberType;
  isDemoData: boolean;
  liveSupplierConnected: boolean;
  statusReason: string;
  estimatedFulfilmentTime: string;
  pricing: VirtualNumberOptionPricingBreakdown | null;
}

const RECENT_COUNTRIES_KEY = 'hh_vn_recent_countries';
const ALPHABET_LETTERS = ['ALL', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

function statusToneAndLabel(status: VirtualNumberAvailabilityStatus): {
  label: string;
  tone: 'emerald' | 'yellow' | 'red' | 'neutral';
} {
  switch (status) {
    case 'available':
      return { label: 'Available (Demo)', tone: 'emerald' };
    case 'temporarily_unavailable':
      return { label: 'Temporarily Unavailable', tone: 'yellow' };
    case 'unsupported':
      return { label: 'Unsupported', tone: 'red' };
    case 'supplier_integration_pending':
      return { label: 'Supplier Integration Pending', tone: 'neutral' };
  }
}

export function VirtualNumbersHub() {
  const { getIdToken, subscriptionEntitlements } = useAuth();
  const { navigate } = useRouter();

  // Filter & directory state
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<string>('All');
  const [letter, setLetter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<
    VirtualNumberAvailabilityStatus | 'all'
  >('all');
  const [popularOnly, setPopularOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'az'>('popular');
  const [page, setPage] = useState(1);

  const [dirLoading, setDirLoading] = useState(true);
  const [dirError, setDirError] = useState<string | null>(null);
  const [directoryData, setDirectoryData] = useState<CountriesApiResponse | null>(null);

  // Recently viewed countries (browser localStorage only)
  const [recentIsos, setRecentIsos] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_COUNTRIES_KEY);
      if (!raw) return ['US', 'GB', 'NG'];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 6) : ['US', 'GB', 'NG'];
    } catch {
      return ['US', 'GB', 'NG'];
    }
  });

  // Guided 6-step configurator state
  const [selectedIso, setSelectedIso] = useState<string>('US');
  const [countryLoading, setCountryLoading] = useState(false);
  const [countryDetail, setCountryDetail] = useState<CountryAvailabilityApiResponse | null>(null);
  const [selectedServiceCode, setSelectedServiceCode] =
    useState<VirtualNumberServiceCode>('whatsapp_business');
  const [verifiedCheck, setVerifiedCheck] = useState<AvailabilityCheckResponse | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    setDirError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '24',
        sortBy,
        region,
        availability: availabilityFilter,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (letter !== 'ALL') qs.set('letter', letter);
      if (popularOnly) qs.set('popularOnly', 'true');

      const res = await apiRequest<CountriesApiResponse>(
        `/api/v1/virtual-numbers/countries?${qs.toString()}`,
        { idToken: token },
      );
      setDirectoryData(res);
    } catch (err) {
      setDirError(
        err instanceof Error ? err.message : 'Unable to load Virtual Numbers country directory.',
      );
    } finally {
      setDirLoading(false);
    }
  }, [availabilityFilter, getIdToken, letter, page, popularOnly, region, search, sortBy]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const loadCountryServices = useCallback(
    async (isoCode: string) => {
      setCountryLoading(true);
      setCheckError(null);
      setVerifiedCheck(null);
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await apiRequest<CountryAvailabilityApiResponse>(
          `/api/v1/virtual-numbers/countries/${encodeURIComponent(isoCode)}/availability`,
          { idToken: token },
        );
        setCountryDetail(res);
        // Auto-select first available service if current one isn't available
        const svcs = res.summary.services;
        const currentMatch = svcs.find((s) => s.serviceCode === selectedServiceCode);
        if (!currentMatch || currentMatch.availabilityStatus !== 'available') {
          const firstAvail = svcs.find((s) => s.availabilityStatus === 'available') ?? svcs[0];
          if (firstAvail) {
            setSelectedServiceCode(firstAvail.serviceCode);
          }
        }
      } catch (err) {
        setCheckError(
          err instanceof Error ? err.message : 'Unable to inspect country availability.',
        );
      } finally {
        setCountryLoading(false);
      }
    },
    [getIdToken, selectedServiceCode],
  );

  useEffect(() => {
    void loadCountryServices(selectedIso);
  }, [selectedIso, loadCountryServices]);

  const handleSelectCountry = (isoCode: string) => {
    const norm = isoCode.toUpperCase();
    setSelectedIso(norm);
    setVerifiedCheck(null);
    setCheckError(null);
    setRecentIsos((prev) => {
      const next = [norm, ...prev.filter((c) => c !== norm)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_COUNTRIES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const selectedServiceOption: VirtualNumberServiceOptionView | null = useMemo(() => {
    if (!countryDetail) return null;
    return (
      countryDetail.summary.services.find((s) => s.serviceCode === selectedServiceCode) ??
      countryDetail.summary.services[0] ??
      null
    );
  }, [countryDetail, selectedServiceCode]);

  const handleVerifyOnServer = async () => {
    if (!selectedServiceOption || !countryDetail) return;
    setCheckingServer(true);
    setCheckError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const res = await apiRequest<AvailabilityCheckResponse>(
        '/api/v1/virtual-numbers/check-availability',
        {
          method: 'POST',
          idToken: token,
          body: {
            isoCode: countryDetail.summary.country.isoCode,
            serviceCode: selectedServiceOption.serviceCode,
            numberType: selectedServiceOption.numberType,
          },
        },
      );
      setVerifiedCheck(res);
    } catch (err) {
      setVerifiedCheck(null);
      setCheckError(
        err instanceof Error ? err.message : 'Server availability verification failed.',
      );
    } finally {
      setCheckingServer(false);
    }
  };

  const handleProceedToCheckout = () => {
    if (!countryDetail || !selectedServiceOption || !verifiedCheck?.available) return;
    const qs = new URLSearchParams({
      productId: 'prod-01',
      vnIso: countryDetail.summary.country.isoCode,
      vnService: selectedServiceOption.serviceCode,
      vnType: selectedServiceOption.numberType,
    });
    navigate(`/orders?${qs.toString()}`);
  };

  const currentStep = verifiedCheck?.available
    ? 6
    : selectedServiceOption?.availabilityStatus === 'available'
      ? 5
      : countryDetail
        ? 2
        : 1;

  const activePlanId =
    subscriptionEntitlements?.planId ?? directoryData?.effectivePlan ?? 'starter';

  return (
    <div className="space-y-6">
      {/* Honest Demo & Starter+Pro Eligibility Banner */}
      <Alert
        tone="info"
        title={`Global Virtual Numbers Directory (${directoryData?.totalSupportedDirectoryCountries ?? 138} Countries) — Starter & Pro Eligible`}
      >
        <div className="space-y-1">
          <p>
            Available on both <strong>Starter</strong> and <strong>Pro</strong> plans (current plan:{' '}
            <strong>{activePlanId.toUpperCase()}</strong>). 10 seeded demo corridors offer interactive
            sandbox availability; all remaining ISO countries are clearly marked{' '}
            <strong>Supplier Integration Pending</strong> until an approved live provider is connected.
          </p>
        </div>
      </Alert>

      {/* Guided 6-Step Progress Indicator */}
      <Card padding="sm">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {[
            { step: 1, title: '1. Select Country' },
            { step: 2, title: '2. Service & Type' },
            { step: 3, title: '3. Route Options' },
            { step: 4, title: '4. Option A Pricing' },
            { step: 5, title: '5. Server Check' },
            { step: 6, title: '6. Sandbox Order' },
          ].map((s) => {
            const done = currentStep > s.step;
            const active = currentStep === s.step;
            return (
              <div
                key={s.step}
                className={`rounded-[8px] border px-2.5 py-2 flex items-center gap-1.5 ${
                  active
                    ? 'border-[#0D0F12] bg-[#FEFCE8] text-[#0D0F12] font-bold'
                    : done
                      ? 'border-[#10B981]/50 bg-[#ECFDF5] text-[#065F46] font-semibold'
                      : 'border-[#E5E5E0] bg-[#F8F8F6] text-[#525866]'
                }`}
              >
                <span className="truncate">{s.title}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: 138-Country Searchable & Paginated Directory */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Step 1: Search & Select Country Corridor"
            description={
              directoryData
                ? `Showing ${directoryData.items.length} of ${directoryData.totalCount} matching countries (${directoryData.totalSupportedDirectoryCountries} total ISO corridors)`
                : 'Search by country name, ISO code, or dialing prefix'
            }
            action={<Globe className="w-4 h-4 text-[#0D0F12]" />}
          />
          <CardBody className="space-y-4">
            {/* Search & Quick Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <Input
                  label="Search Country, ISO or Dial Code"
                  placeholder="e.g. Nigeria, +234, US, GB, Kenya..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  leftAdornment={<Search className="w-4 h-4" />}
                />
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <label className="block text-xs font-medium text-[#0D0F12]">Availability</label>
                <select
                  aria-label="Filter by availability status"
                  value={availabilityFilter}
                  onChange={(e) => {
                    setAvailabilityFilter(
                      e.target.value as VirtualNumberAvailabilityStatus | 'all',
                    );
                    setPage(1);
                  }}
                  className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-2.5 py-2 text-xs text-[#0D0F12]"
                >
                  <option value="all">All Statuses</option>
                  <option value="available">Available (Demo Corridors)</option>
                  <option value="supplier_integration_pending">Integration Pending</option>
                  <option value="temporarily_unavailable">Temporarily Unavailable</option>
                  <option value="unsupported">Unsupported</option>
                </select>
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <label className="block text-xs font-medium text-[#0D0F12]">Sort</label>
                <select
                  aria-label="Sort countries"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as 'popular' | 'az');
                    setPage(1);
                  }}
                  className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-2.5 py-2 text-xs text-[#0D0F12]"
                >
                  <option value="popular">Popular First</option>
                  <option value="az">Alphabetical (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Region Filter Pills + Popular Toggle */}
            <div className="flex flex-wrap items-center gap-1.5">
              {['All', ...VIRTUAL_NUMBER_REGIONS].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRegion(r);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                    region === r
                      ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                      : 'bg-white text-[#525866] border-[#E5E5E0] hover:bg-[#F8F8F6]'
                  }`}
                >
                  {r}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPopularOnly((p) => !p);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  popularOnly
                    ? 'bg-[#FDE047] text-[#0D0F12] border-[#0D0F12]'
                    : 'bg-white text-[#525866] border-[#E5E5E0] hover:bg-[#F8F8F6]'
                }`}
              >
                Popular Markets
              </button>
            </div>

            {/* A-Z Quick Filter Bar */}
            <div className="flex flex-wrap gap-1 pt-2 border-t border-[#E5E5E0]">
              {ALPHABET_LETTERS.map((ltr) => (
                <button
                  key={ltr}
                  type="button"
                  onClick={() => {
                    setLetter(ltr);
                    setPage(1);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono cursor-pointer ${
                    letter === ltr
                      ? 'bg-[#0D0F12] text-white font-bold'
                      : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]'
                  }`}
                >
                  {ltr}
                </button>
              ))}
            </div>

            {/* Recently Viewed Quick Chips */}
            {recentIsos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                <span className="text-[#525866] font-medium">Recently viewed:</span>
                {recentIsos.map((iso) => (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleSelectCountry(iso)}
                    className={`px-2 py-0.5 rounded border text-xs font-mono cursor-pointer ${
                      selectedIso === iso
                        ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                        : 'bg-[#F8F8F6] text-[#0D0F12] border-[#E5E5E0] hover:bg-white'
                    }`}
                  >
                    {iso}
                  </button>
                ))}
              </div>
            )}

            {dirError && (
              <Alert tone="error" title="Directory Error">
                {dirError}
              </Alert>
            )}

            {dirLoading && !directoryData ? (
              <LoadingState rows={4} label="Loading 138-country virtual number directory..." />
            ) : !directoryData || directoryData.items.length === 0 ? (
              <EmptyState
                title="No matching countries found"
                description="Reset search or A–Z filters to inspect all 138 supported ISO countries."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearch('');
                      setRegion('All');
                      setLetter('ALL');
                      setAvailabilityFilter('all');
                      setPopularOnly(false);
                      setPage(1);
                    }}
                  >
                    Reset Country Filters
                  </Button>
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {directoryData.items.map((item) => {
                    const active = selectedIso === item.isoCode;
                    const st = statusToneAndLabel(item.overallAvailability);
                    return (
                      <button
                        key={item.isoCode}
                        type="button"
                        onClick={() => handleSelectCountry(item.isoCode)}
                        className={`text-left rounded-[10px] border p-3 transition-colors cursor-pointer space-y-1.5 ${
                          active
                            ? 'border-[#0D0F12] bg-[#FEFCE8]/70'
                            : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#0D0F12] truncate">
                            {item.flag} {item.countryName}
                          </span>
                          <span className="font-mono text-xs text-[#525866] shrink-0">
                            {item.dialCode} · {item.isoCode}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <Badge tone={st.tone}>{st.label}</Badge>
                          <span className="font-mono text-[#0D0F12] tabular-nums">
                            {item.startingSellingPriceKobo !== null
                              ? `From ${formatKoboAsNaira(item.startingSellingPriceKobo)}`
                              : 'No pricing yet'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#525866]">
                          {item.region} ·{' '}
                          {item.availableServicesCount > 0
                            ? `${item.availableServicesCount} demo service(s)`
                            : 'Awaiting live integration'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between pt-3 border-t border-[#E5E5E0] text-xs">
                  <span className="text-[#525866] tabular-nums">
                    Page {directoryData.page} of {directoryData.totalPages} ({directoryData.totalCount}{' '}
                    countries)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={directoryData.page <= 1}
                      leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={directoryData.page >= directoryData.totalPages}
                      rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                      onClick={() => setPage((p) => Math.min(directoryData.totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardBody>
        </Card>

        {/* RIGHT: Steps 2–6 Country Configurator, Option A Pricing & Server Check */}
        <Card elevated className="lg:col-span-5">
          <CardHeader
            title={
              countryDetail
                ? `${countryDetail.summary.country.flag} ${countryDetail.summary.country.countryName} (${countryDetail.summary.country.dialCode})`
                : `Configuring ${selectedIso}`
            }
            description={
              countryDetail
                ? `${countryDetail.summary.country.region} · ${countryDetail.summary.isDemoData ? 'Demo Seed Corridor' : 'Integration Pending Corridor'}`
                : 'Loading corridor matrix...'
            }
            action={<Phone className="w-4 h-4 text-[#0D0F12]" />}
          />
          <CardBody className="space-y-4">
            {countryLoading && !countryDetail ? (
              <LoadingState rows={3} label="Inspecting services & availability..." />
            ) : countryDetail ? (
              <>
                <Alert
                  tone={countryDetail.summary.isDemoData ? 'info' : 'warning'}
                  title={
                    countryDetail.summary.isDemoData
                      ? 'Demo Corridor (Sandbox Simulation)'
                      : 'Live Supplier Integration Pending'
                  }
                >
                  {countryDetail.summary.supplierNotice}
                </Alert>

                {/* Step 2 & 3: Service & Number Type Matrix */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0D0F12]">
                    Steps 2 & 3: Select Service & Route Type
                  </p>
                  <div className="space-y-2">
                    {countryDetail.summary.services.map((svc) => {
                      const active = selectedServiceOption?.serviceCode === svc.serviceCode;
                      const st = statusToneAndLabel(svc.availabilityStatus);
                      return (
                        <button
                          key={svc.serviceCode}
                          type="button"
                          onClick={() => {
                            setSelectedServiceCode(svc.serviceCode);
                            setVerifiedCheck(null);
                            setCheckError(null);
                          }}
                          className={`w-full text-left rounded-[10px] border p-3 transition-colors cursor-pointer space-y-1 ${
                            active
                              ? 'border-[#0D0F12] bg-[#FEFCE8]/80'
                              : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0D0F12]">
                              {svc.serviceLabel}
                            </span>
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866]">
                            <span>
                              Type: {VIRTUAL_NUMBER_TYPE_LABELS[svc.numberType]} ·{' '}
                              <Clock className="w-3 h-3 inline mr-0.5" />
                              {svc.estimatedFulfilmentTime}
                            </span>
                            <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                              {svc.pricing
                                ? formatKoboAsNaira(svc.pricing.resellerSellingPriceKobo)
                                : '—'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#525866]">{svc.statusReason}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 4: Option A Pricing Breakdown (Reseller Only sees Wholesale Cost) */}
                {selectedServiceOption && (
                  <div className="rounded-[12px] border border-[#E5E5E0] bg-[#F8F8F6] p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0D0F12]">
                        Step 4: Option A Pricing Breakdown
                      </span>
                      {selectedServiceOption.isDemoData && <Badge tone="neutral">Demo Data</Badge>}
                    </div>

                    {selectedServiceOption.pricing ? (
                      <div className="divide-y divide-[#E5E5E0]">
                        {selectedServiceOption.pricing.supplierCostKobo !== null && (
                          <div className="py-1.5 flex justify-between">
                            <span className="text-[#525866]">Wholesale Supply Cost (Reseller Only)</span>
                            <span className="font-mono text-[#0D0F12] tabular-nums">
                              {formatKoboAsNaira(selectedServiceOption.pricing.supplierCostKobo)}
                            </span>
                          </div>
                        )}
                        <div className="py-1.5 flex justify-between">
                          <span className="text-[#525866]">Customer Selling Price (No Surcharge)</span>
                          <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                            {formatKoboAsNaira(
                              selectedServiceOption.pricing.resellerSellingPriceKobo,
                            )}
                          </span>
                        </div>
                        <div className="py-1.5 flex justify-between">
                          <span className="text-[#525866]">HUSTLE HUB Fee (2.5%)</span>
                          <span className="font-mono text-[#525866] tabular-nums">
                            -{formatKoboAsNaira(selectedServiceOption.pricing.platformFeeKobo)}
                          </span>
                        </div>
                        <div className="py-1.5 flex justify-between">
                          <span className="text-[#525866]">Est. Paystack Fee (Sandbox)</span>
                          <span className="font-mono text-[#525866] tabular-nums">
                            -{formatKoboAsNaira(selectedServiceOption.pricing.gatewayFeeKobo)}
                          </span>
                        </div>
                        {selectedServiceOption.pricing.expectedResellerMarginKobo !== null && (
                          <div className="py-1.5 flex justify-between">
                            <span className="font-semibold text-[#0D0F12]">Expected Net Margin</span>
                            <span
                              className={`font-mono font-bold tabular-nums ${
                                selectedServiceOption.pricing.isCheckoutViable
                                  ? 'text-[#059669]'
                                  : 'text-[#DC2626]'
                              }`}
                            >
                              {formatKoboAsNaira(
                                selectedServiceOption.pricing.expectedResellerMarginKobo,
                              )}{' '}
                              ({selectedServiceOption.pricing.marginPercent ?? 0}%)
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[#525866]">
                        Pricing is unavailable for this service because status is{' '}
                        <strong>{selectedServiceOption.availabilityStatus}</strong>.
                      </p>
                    )}
                  </div>
                )}

                {checkError && (
                  <Alert tone="error" title="Availability Check">
                    {checkError}
                  </Alert>
                )}

                {verifiedCheck && (
                  <Alert
                    tone={verifiedCheck.available ? 'success' : 'warning'}
                    title={
                      verifiedCheck.available
                        ? 'Step 5 Passed: Corridor Verified Available on Server'
                        : `Corridor Status: ${verifiedCheck.availabilityStatus}`
                    }
                  >
                    {verifiedCheck.statusReason} (Plan: {verifiedCheck.eligiblePlan.toUpperCase()})
                  </Alert>
                )}

                {/* Step 5 & Step 6 Actions */}
                <div className="space-y-2.5 pt-2">
                  {!subscriptionEntitlements?.canCreateNewSales ? (
                    <Button
                      variant="highlight"
                      fullWidth
                      leftIcon={<Sparkles className="w-4 h-4" />}
                      onClick={() => navigate('/checkout')}
                    >
                      Activate Starter or Pro Plan to Reserve Numbers
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        fullWidth
                        isLoading={checkingServer}
                        disabled={
                          !selectedServiceOption ||
                          selectedServiceOption.availabilityStatus !== 'available'
                        }
                        leftIcon={<ShieldCheck className="w-4 h-4" />}
                        onClick={() => void handleVerifyOnServer()}
                      >
                        {selectedServiceOption?.availabilityStatus === 'available'
                          ? 'Step 5: Verify Corridor Availability on Server'
                          : 'Selected Corridor Not Available for Reservation'}
                      </Button>

                      <Button
                        variant="primary"
                        fullWidth
                        disabled={!verifiedCheck?.available}
                        leftIcon={
                          verifiedCheck?.available ? (
                            <ShoppingBag className="w-4 h-4" />
                          ) : (
                            <ShieldAlert className="w-4 h-4" />
                          )
                        }
                        onClick={handleProceedToCheckout}
                      >
                        {verifiedCheck?.available
                          ? 'Step 6: Continue to Sandbox Order Checkout'
                          : 'Run Step 5 Verification First'}
                      </Button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-[#525866]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  <span>
                    Orders create a short-lived sandbox reservation and forbid duplicate allocation on the same idempotency attempt.
                  </span>
                </div>
              </>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
