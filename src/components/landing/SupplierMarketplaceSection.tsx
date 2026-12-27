import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Gamepad2,
  Gift,
  Globe,
  Layers,
  PackageCheck,
  Plus,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import {
  RESELLER_BENEFITS,
  SAMPLE_SUPPLIER_SUBMISSIONS,
  SUPPLIER_BENEFITS,
  SUPPLIER_MARKETPLACE_CATEGORIES,
  type SupplierMarketplaceCategory,
} from '../../data/landingContent';
import { calculateMarketplaceGrossMargin } from '../../lib/profitEngine';
import { useRouter } from '../../lib/RouterContext';

function CategoryIcon({ iconKey }: { iconKey: SupplierMarketplaceCategory['iconKey'] }) {
  const cls = 'w-5 h-5 text-[#5B21B6]';
  switch (iconKey) {
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
    case 'gamepad':
      return <Gamepad2 className={cls} aria-hidden="true" />;
    case 'gift':
      return <Gift className={cls} aria-hidden="true" />;
    case 'smartphone':
      return <Smartphone className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'globe':
      return <Globe className={cls} aria-hidden="true" />;
  }
}

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function SupplierMarketplaceSection() {
  const { navigate } = useRouter();
  const [addedListingIds, setAddedListingIds] = useState<string[]>(['sub-cloud-suite']);
  const [showSupplierComingSoon, setShowSupplierComingSoon] = useState(false);

  const toggleDemoListing = (id: string) => {
    setAddedListingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const approvedDemoListings = SAMPLE_SUPPLIER_SUBMISSIONS.filter(
    (item) => item.reviewStatus === 'Approved Preview',
  );

  return (
    <section
      id="supplier-marketplace"
      className="scroll-mt-20 py-16 lg:py-24 bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_100%)] border-y border-[#DDD6FE]/80 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-bold tracking-wider uppercase text-[#6D28D9]">
            SUPPLIER MARKETPLACE
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-[#0D0F12] leading-[1.12] tracking-tight text-balance">
            One product. More sellers. More opportunities.
          </h2>
          <p className="text-base text-[#3F3D56] leading-relaxed max-w-2xl">
            HUSTLE HUB connects approved digital product suppliers with independent resellers.
            Suppliers reach more storefronts, and resellers stock their shops without holding
            physical inventory.
          </p>
        </div>

        {/* Two Prominent Side-by-Side White Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* CARD A: FOR SUPPLIERS */}
          <div className="rounded-[24px] bg-white border border-[#DDD6FE] p-6 sm:p-8 shadow-[0_14px_34px_-16px_rgba(91,33,182,0.16)] flex flex-col justify-between gap-7">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#EDE9FE]">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-[14px] bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center shrink-0">
                    <Truck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                      For Suppliers
                    </p>
                    <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12] leading-tight">
                      Have products to sell?
                    </h3>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#5B21B6] bg-[#F5F3FF] border border-[#DDD6FE] rounded-full px-2.5 py-1 whitespace-nowrap shrink-0">
                  Preview
                </span>
              </div>

              {/* 3-step inline workflow strip */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { step: '01', label: 'Submit listing' },
                  { step: '02', label: 'Compliance review' },
                  { step: '03', label: 'Reach resellers' },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[12px] bg-[#F5F3FF] border border-[#EDE9FE] px-3 py-2.5"
                  >
                    <span className="block font-mono text-[10px] font-bold text-[#6D28D9]">
                      {item.step}
                    </span>
                    <span className="block text-[11px] font-semibold text-[#0D0F12] leading-snug mt-0.5">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Supplier benefits */}
              <ul className="space-y-2.5">
                {SUPPLIER_BENEFITS.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-sm text-[#1F2937]">
                    <span className="w-5 h-5 rounded-full bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              {/* Compact sample submissions table */}
              <div className="rounded-[16px] bg-[#F8F8F6] border border-[#E5E5E0] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E5E5E0] flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#0D0F12] flex items-center gap-1.5">
                    <PackageCheck className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    Sample Submissions
                  </span>
                  <span className="text-[#525866]">Illustrative UI</span>
                </div>
                <div className="divide-y divide-[#E5E5E0]">
                  {SAMPLE_SUPPLIER_SUBMISSIONS.map((listing) => (
                    <div
                      key={listing.id}
                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0D0F12] truncate">{listing.title}</p>
                        <p className="text-[11px] text-[#525866]">{listing.category}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                          {formatNaira(listing.supplierPriceNaira)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                            listing.reviewStatus === 'Approved Preview'
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : 'bg-[#F5F3FF] text-[#6D28D9]'
                          }`}
                        >
                          {listing.reviewStatus === 'Approved Preview' ? (
                            <BadgeCheck className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3 h-3" aria-hidden="true" />
                          )}
                          {listing.reviewStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSupplierComingSoon((prev) => !prev)}
                aria-expanded={showSupplierComingSoon}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>Become a Supplier</span>
                <ArrowRight className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </button>
              <p className="text-[11px] text-[#525866] text-center leading-relaxed">
                Preview only — supplier onboarding, approval queues, and payout requests are not yet
                active in live production.
              </p>

              {showSupplierComingSoon && (
                <div
                  role="region"
                  aria-label="Supplier onboarding availability notice"
                  className="rounded-[14px] bg-[#F5F3FF] border border-[#DDD6FE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#5B21B6]">
                      Supplier Onboarding Is Coming Soon
                    </p>
                    <p className="text-xs text-[#3F3D56] leading-relaxed">
                      Live supplier registration, product approval review queues, and settlement
                      workflows are pending backend rollout and are not operational in this preview.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSupplierComingSoon(false)}
                    className="px-3.5 py-1.5 rounded-full border border-[#DDD6FE] bg-white text-[11px] font-semibold text-[#0D0F12] hover:bg-[#EDE9FE] transition-colors cursor-pointer self-start sm:self-center whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* CARD B: FOR RESELLERS */}
          <div className="rounded-[24px] bg-white border border-[#DDD6FE] p-6 sm:p-8 shadow-[0_14px_34px_-16px_rgba(91,33,182,0.16)] flex flex-col justify-between gap-7">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#EDE9FE]">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                      For Resellers
                    </p>
                    <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12] leading-tight">
                      Want more products to sell?
                    </h3>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#0D0F12] bg-[#FEFCE8] border border-[#FDE047] rounded-full px-2.5 py-1 whitespace-nowrap shrink-0">
                  Interactive Demo
                </span>
              </div>

              {/* 3-step inline workflow strip */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { step: '01', label: 'Pick approved items' },
                  { step: '02', label: 'Set your price' },
                  { step: '03', label: 'Track margin' },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[12px] bg-[#F5F3FF] border border-[#EDE9FE] px-3 py-2.5"
                  >
                    <span className="block font-mono text-[10px] font-bold text-[#6D28D9]">
                      {item.step}
                    </span>
                    <span className="block text-[11px] font-semibold text-[#0D0F12] leading-snug mt-0.5">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Reseller benefits */}
              <ul className="space-y-2.5">
                {RESELLER_BENEFITS.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-sm text-[#1F2937]">
                    <span className="w-5 h-5 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              {/* Interactive approved demo listings shelf */}
              <div className="rounded-[16px] bg-[#F8F8F6] border border-[#E5E5E0] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E5E5E0] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#0D0F12]">
                    Demo Approved Shelf (click to toggle)
                  </span>
                  <span className="font-mono font-bold text-[#5B21B6]">
                    {addedListingIds.length} added
                  </span>
                </div>
                <div className="divide-y divide-[#E5E5E0]">
                  {approvedDemoListings.map((listing) => {
                    const isAdded = addedListingIds.includes(listing.id);
                    const grossMargin = calculateMarketplaceGrossMargin({
                      customerPaymentNaira: listing.suggestedSellingPriceNaira,
                      supplierProductCostNaira: listing.supplierPriceNaira,
                    }).resellerGrossMarginNaira;

                    return (
                      <div
                        key={listing.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-bold text-[#0D0F12] truncate">
                            {listing.title}
                          </p>
                          <p className="text-[11px] text-[#525866] tabular-nums">
                            Cost{' '}
                            <span className="font-mono font-semibold text-[#0D0F12]">
                              {formatNaira(listing.supplierPriceNaira)}
                            </span>{' '}
                            · Demo retail{' '}
                            <span className="font-mono font-semibold text-[#0D0F12]">
                              {formatNaira(listing.suggestedSellingPriceNaira)}
                            </span>{' '}
                            · Gross{' '}
                            <span className="font-mono font-bold text-[#047857] whitespace-nowrap">
                              +{formatNaira(grossMargin)}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleDemoListing(listing.id)}
                          aria-pressed={isAdded}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isAdded
                              ? 'bg-[#0D0F12] text-[#FDE047]'
                              : 'bg-[#F8F8F6] text-[#0D0F12] border border-[#E5E5E0] hover:border-[#0D0F12]'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add to Store</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>Explore Marketplace</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <p className="text-[11px] text-[#525866] text-center leading-relaxed">
                Demo preview only — toggling items illustrates storefront selection without live
                order routing or payment settlement.
              </p>
            </div>
          </div>
        </div>

        {/* Supported Marketplace Categories */}
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold tracking-wider uppercase text-[#6D28D9]">
                Eligible Submission Categories
              </p>
              <h3 className="font-heading text-xl sm:text-2xl font-extrabold text-[#0D0F12]">
                Categories reviewed for marketplace quality
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#3F3D56] max-w-md">
              Every supplier submission goes through eligibility and acceptable-use review before
              resellers can list it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SUPPLIER_MARKETPLACE_CATEGORIES.map((category) => (
              <div
                key={category.id}
                className="rounded-[18px] bg-white/95 border border-[#DDD6FE] p-4 sm:p-5 flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-[12px] bg-[#EDE9FE] flex items-center justify-center shrink-0">
                  <CategoryIcon iconKey={category.iconKey} />
                </div>
                <div className="space-y-1 min-w-0">
                  <h4 className="font-heading text-sm sm:text-base font-extrabold text-[#0D0F12]">
                    {category.name}
                  </h4>
                  <p className="text-xs text-[#525866] leading-relaxed">{category.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Acceptable Use Safeguard */}
          <div
            role="note"
            className="rounded-[18px] bg-white border border-[#DDD6FE] px-5 py-4 flex items-start gap-3.5"
          >
            <div className="w-9 h-9 rounded-[10px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 text-xs sm:text-sm text-[#0D0F12]">
              <p className="font-bold">Strict Acceptable-Use &amp; Listing Safeguard</p>
              <p className="text-[#525866] leading-relaxed">
                HUSTLE HUB strictly prohibits unauthorised account transfers, stolen accounts,
                compromised credentials, or policy-violating digital goods. Only legitimate,
                verifiably sourced products are eligible for marketplace review.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
