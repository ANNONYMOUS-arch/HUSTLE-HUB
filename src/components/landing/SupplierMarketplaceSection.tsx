import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Gamepad2,
  Gift,
  Globe,
  Info,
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
  RESELLER_MARKETPLACE_CAPABILITIES,
  SAMPLE_SUPPLIER_SUBMISSIONS,
  SUPPLIER_BENEFITS,
  SUPPLIER_CAPABILITIES,
  SUPPLIER_MARKETPLACE_CATEGORIES,
  type SupplierMarketplaceCategory,
} from '../../data/landingContent';
import { calculateMarketplaceGrossMargin } from '../../lib/profitEngine';
import { useRouter } from '../../lib/RouterContext';

function CategoryIcon({ iconKey }: { iconKey: SupplierMarketplaceCategory['iconKey'] }) {
  const cls = 'w-5 h-5 text-[#0D0F12]';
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

  const earningsExample = calculateMarketplaceGrossMargin({
    customerPaymentNaira: 3000,
    supplierProductCostNaira: 2000,
  });

  return (
    <section
      id="supplier-marketplace"
      className="scroll-mt-20 py-16 lg:py-24 bg-[#F8F8F6] border-t border-[#E5E5E0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Section Introduction (§20) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
              THE SUPPLIER MARKETPLACE
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] leading-tight">
              Got digital products to sell? Let other stores sell them for you.
            </h2>
            <p className="text-base text-[#525866] leading-relaxed max-w-2xl">
              List your eligible digital products on HUSTLE HUB. Other resellers can add approved
              listings to their stores, set their selling prices and reach more customers.
            </p>
          </div>

          {/* Two Marketplace Participants */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[18px] bg-[#0D0F12] text-white p-5 border border-[#0D0F12] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                  Participant 1
                </span>
                <Truck className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </div>
              <h3 className="font-heading text-lg font-extrabold text-white">Suppliers</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Provide eligible digital products, descriptions, and wholesale pricing for platform
                review.
              </p>
            </div>

            <div className="rounded-[18px] bg-white text-[#0D0F12] p-5 border border-[#E5E5E0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">
                  Participant 2
                </span>
                <Store className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <h3 className="font-heading text-lg font-extrabold">Resellers</h3>
              <p className="text-xs text-[#525866] leading-relaxed">
                Add approved supplier listings to their storefronts and set their own selling
                prices.
              </p>
            </div>
          </div>
        </div>

        {/* Visually Distinct Side-by-Side Demonstrations (§21 & §22) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* LEFT: SUPPLIER EXPERIENCE (Dark Workspace Mockup) */}
          <div className="rounded-[22px] bg-[#0D0F12] text-white p-6 sm:p-8 border border-[#1E222A] flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-[10px] bg-[#FDE047] text-[#0D0F12] flex items-center justify-center">
                    <PackageCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                      Supplier Experience
                    </p>
                    <h3 className="font-heading text-lg font-extrabold text-white">
                      Submit &amp; Manage Wholesale Listings
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#D1D5DB] whitespace-nowrap">
                  Illustrative UI Mockup
                </span>
              </div>

              {/* Supplier Workflow Capabilities (9 items) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUPPLIER_CAPABILITIES.map((capability, idx) => (
                  <div
                    key={capability}
                    className="flex items-center gap-2.5 rounded-[12px] bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-[#E5E7EB]"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#FDE047] shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{capability}</span>
                  </div>
                ))}
              </div>

              {/* Sample Listing Submission Table (non-operational preview) */}
              <div className="rounded-[16px] bg-white/[0.04] border border-white/10 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[11px] text-[#A1A7B3]">
                  <span className="font-semibold text-white">Sample Supplier Submissions</span>
                  <span>No live marketplace metrics</span>
                </div>
                <div className="divide-y divide-white/10">
                  {SAMPLE_SUPPLIER_SUBMISSIONS.map((listing) => (
                    <div
                      key={listing.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{listing.title}</p>
                        <p className="text-[11px] text-[#A1A7B3]">{listing.category}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-semibold text-[#FDE047]">
                          {formatNaira(listing.supplierPriceNaira)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                            listing.reviewStatus === 'Approved Preview'
                              ? 'bg-[#10B981]/20 text-[#34D399]'
                              : 'bg-white/10 text-[#D1D5DB]'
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

            <p className="text-[11px] text-[#A1A7B3] pt-2 border-t border-white/10">
              Preview only: Supplier registration, approval review queues, and payout requests are
              not live in Milestone 1.
            </p>
          </div>

          {/* RIGHT: RESELLER EXPERIENCE (Crisp Light Store Preview) */}
          <div className="rounded-[22px] bg-white text-[#0D0F12] p-6 sm:p-8 border border-[#E5E5E0] shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5E5E0]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-[10px] bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                      Reseller Experience
                    </p>
                    <h3 className="font-heading text-lg font-extrabold text-[#0D0F12]">
                      Browse Listings &amp; Set Prices
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[11px] font-bold text-[#0D0F12] whitespace-nowrap shrink-0">
                  Interactive Demo Preview
                </span>
              </div>

              {/* Reseller Workflow Capabilities (7 items) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RESELLER_MARKETPLACE_CAPABILITIES.map((capability) => (
                  <div
                    key={capability}
                    className="flex items-center gap-2 rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] px-3 py-2 text-xs text-[#0D0F12]"
                  >
                    <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                    <span>{capability}</span>
                  </div>
                ))}
              </div>

              {/* Interactive Approved Listings Demo */}
              <div className="rounded-[16px] bg-[#F8F8F6] border border-[#E5E5E0] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E5E5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525866]">
                  <span className="font-semibold text-[#0D0F12]">
                    Demo Approved Listings (Click to toggle in preview shelf)
                  </span>
                  <span className="font-mono font-semibold text-[#0D0F12]">
                    {addedListingIds.length} in preview store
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
                        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                      >
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-[#0D0F12]">{listing.title}</p>
                          <p className="text-[11px] text-[#525866]">
                            Supplier cost{' '}
                            <span className="font-mono font-semibold text-[#0D0F12]">
                              {formatNaira(listing.supplierPriceNaira)}
                            </span>{' '}
                            · Demo price{' '}
                            <span className="font-mono font-semibold text-[#0D0F12]">
                              {formatNaira(listing.suggestedSellingPriceNaira)}
                            </span>{' '}
                            · Gross margin{' '}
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
                              <span>Added to Demo Store</span>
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

            <p className="text-[11px] text-[#525866] pt-2 border-t border-[#E5E5E0]">
              Demo preview only: Adding items here illustrates storefront selection without live
              order routing or payment settlement.
            </p>
          </div>
        </div>

        {/* Marketplace Product Categories + Policy Safeguard (§23) */}
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
                ELIGIBLE MARKETPLACE CATEGORIES
              </p>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0D0F12]">
                Six supported categories for supplier submissions
              </h3>
            </div>
            <p className="text-sm text-[#525866] max-w-md">
              All supplier listings undergo platform eligibility review before resellers can list
              them.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SUPPLIER_MARKETPLACE_CATEGORIES.map((category) => (
              <div
                key={category.id}
                className="rounded-[18px] bg-white border border-[#E5E5E0] p-5 flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0] flex items-center justify-center shrink-0">
                  <CategoryIcon iconKey={category.iconKey} />
                </div>
                <div className="space-y-1">
                  <h4 className="font-heading text-base font-extrabold text-[#0D0F12]">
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
            className="rounded-[18px] bg-[#FEFCE8] border border-[#FDE047] px-5 py-4 flex items-start gap-3.5"
          >
            <ShieldAlert className="w-5 h-5 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs sm:text-sm text-[#0D0F12]">
              <p className="font-bold">Strict Acceptable-Use &amp; Listing Safeguard</p>
              <p className="text-[#374151] leading-relaxed">
                HUSTLE HUB strictly prohibits unauthorised account transfers, stolen accounts,
                compromised credentials, or policy-violating digital goods. Only legitimate,
                verifiably sourced products are eligible for marketplace approval.
              </p>
            </div>
          </div>
        </div>

        {/* Marketplace Earnings Demonstration (§24) */}
        <div className="rounded-[22px] bg-white border border-[#E5E5E0] p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] text-[11px] font-bold uppercase tracking-wider text-[#0D0F12]">
              Illustrative Margin Example
            </span>
            <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0D0F12] leading-tight">
              How reseller gross margin works on a marketplace listing
            </h3>
            <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
              Suppose a supplier lists an approved digital product at{' '}
              <strong className="text-[#0D0F12] font-semibold">
                {formatNaira(earningsExample.supplierProductCostNaira)}
              </strong>
              , and a reseller sets their storefront selling price at{' '}
              <strong className="text-[#0D0F12] font-semibold">
                {formatNaira(earningsExample.customerPaymentNaira)}
              </strong>{' '}
              for the customer.
            </p>
            <div className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4 flex items-start gap-3 text-xs text-[#525866]">
              <Info className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="text-[#0D0F12]">Important distinction:</strong>{' '}
                {formatNaira(earningsExample.resellerGrossMarginNaira)} represents{' '}
                <strong className="text-[#0D0F12]">reseller gross margin</strong>, not net profit.
                Actual net earnings depend on payment processing fees, applicable marketplace
                commissions, refunds, and other operational costs.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[18px] border border-[#E5E5E0] overflow-hidden bg-[#F8F8F6]">
              <div className="px-5 py-3.5 bg-[#0D0F12] text-white flex items-center justify-between text-xs font-bold">
                <span>Example Transaction Breakdown</span>
                <span className="text-[#FDE047]">Illustrative Only</span>
              </div>
              <table className="w-full text-left border-collapse">
                <tbody className="divide-y divide-[#E5E5E0] text-sm bg-white">
                  <tr>
                    <td className="px-5 py-4 text-[#525866]">Customer payment</td>
                    <td className="px-5 py-4 text-right font-mono font-bold text-[#0D0F12]">
                      {formatNaira(earningsExample.customerPaymentNaira)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-4 text-[#525866]">Supplier product cost</td>
                    <td className="px-5 py-4 text-right font-mono font-bold text-[#0D0F12]">
                      {formatNaira(earningsExample.supplierProductCostNaira)}
                    </td>
                  </tr>
                  <tr className="bg-[#FEFCE8]">
                    <td className="px-5 py-4 font-bold text-[#0D0F12]">
                      Reseller gross margin
                      <span className="block text-[11px] font-normal text-[#525866]">
                        Before payment fees, commissions, refunds &amp; applicable costs
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-lg font-extrabold text-[#0D0F12]">
                      {formatNaira(earningsExample.resellerGrossMarginNaira)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Marketplace Benefits (§25) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-xl font-extrabold text-[#0D0F12]">For suppliers</h3>
              <span className="px-2.5 py-1 rounded-full bg-[#0D0F12] text-[#FDE047] text-[11px] font-bold">
                Supply Side
              </span>
            </div>
            <ul className="space-y-3">
              {SUPPLIER_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-sm text-[#374151]">
                  <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-xl font-extrabold text-[#0D0F12]">For resellers</h3>
              <span className="px-2.5 py-1 rounded-full bg-[#FEFCE8] border border-[#FDE047] text-[#0D0F12] text-[11px] font-bold">
                Store Side
              </span>
            </div>
            <ul className="space-y-3">
              {RESELLER_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-sm text-[#374151]">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Marketplace CTAs (§26) */}
        <div className="rounded-[22px] bg-[#0D0F12] text-white px-6 py-8 sm:px-10 sm:py-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                Choose Your Marketplace Path
              </p>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                Supply eligible digital products or stock your store without inventory risk.
              </h3>
              <p className="text-sm text-[#A1A7B3]">
                No guaranteed sales or earnings are promised; marketplace performance depends on
                product demand, pricing, and store execution.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowSupplierComingSoon((prev) => !prev)}
                aria-expanded={showSupplierComingSoon}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#0D0F12] hover:bg-[#F3F4F6] px-6 py-3 text-xs sm:text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>I HAVE PRODUCTS TO SELL</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3 text-xs sm:text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>I WANT PRODUCTS TO SELL</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showSupplierComingSoon && (
            <div
              role="region"
              aria-label="Supplier onboarding availability notice"
              className="rounded-[16px] bg-white/[0.06] border border-[#FDE047]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#FDE047]">
                  Supplier Onboarding Is Coming Soon
                </p>
                <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
                  Live supplier registration, product approval queues, and payout workflows are
                  planned for a future backend milestone and are not operational in this preview.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSupplierComingSoon(false)}
                className="px-4 py-2 rounded-full border border-white/20 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer self-start sm:self-center whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
