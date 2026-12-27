import React from 'react';
import {
  ArrowRight,
  Gamepad2,
  Gift,
  Mail,
  Phone,
  Plane,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  PRO_ONLY_CATEGORIES,
  STARTER_PRO_CATEGORIES,
  type DigitalCategory,
} from '../../data/mockCatalog';
import { Link, useRouter } from '../../lib/RouterContext';

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'virtual-numbers': Phone,
  'mobile-airtime-data': Smartphone,
  'gaming-products': Gamepad2,
  'digital-gift-cards': Gift,
  'usa-esim-services': Plane,
  'email-addresses': Mail,
  'proxy-services': Shield,
};

const CATEGORY_ROUTE_MAP: Record<string, string> = {
  'virtual-numbers': '/virtual-numbers',
  'mobile-airtime-data': '/airtime-data',
  'gaming-products': '/gaming',
  'digital-gift-cards': '/gift-cards',
  'usa-esim-services': '/usa-esim',
};

function renderCategoryIcon(categoryId: string, className: string) {
  const Icon = CATEGORY_ICON_MAP[categoryId] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}

function getCategoryHref(category: DigitalCategory): string {
  return CATEGORY_ROUTE_MAP[category.id] ?? '/marketplace';
}

export function ProductCatalogueSection() {
  const { navigate } = useRouter();

  // Derive active categories directly from the entitlement source of truth,
  // excluding any deferred/unavailable categories such as Social Media Services.
  const starterCategories = STARTER_PRO_CATEGORIES.filter(
    (category) => category.code.trim().toLowerCase() !== 'deferred',
  );
  const activeProOnlyCategories = PRO_ONLY_CATEGORIES.filter(
    (category) => category.code.trim().toLowerCase() !== 'deferred',
  );
  const allActiveProCategories = [...starterCategories, ...activeProOnlyCategories];

  return (
    <section
      aria-label="Starter vs Pro product categories"
      className="pt-12 lg:pt-16 pb-16 lg:pb-24 bg-transparent border-t border-[#F3E5C2]/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
              Starter vs Pro Product Categories
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] text-balance">
              Start focused, unlock more categories as you grow
            </h2>
            <p className="text-base text-[#525866] leading-relaxed">
              Every category reflects actual plan entitlements—so you know what is ready on Starter
              and which {activeProOnlyCategories.length} additional active categories open up on
              Pro.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="inline-flex items-center gap-2 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-5 py-2.5 text-sm font-semibold transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Explore Full Marketplace Demo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Two-tier side-by-side layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* STARTER PANEL — Warm cream surface */}
          <div className="lg:col-span-5 rounded-[24px] bg-[#FFFBEB] border border-[#FDE68A] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3 pb-5 border-b border-[#FDE68A]/80">
                <div className="space-y-1">
                  <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                    Starter Plan · {starterCategories.length} Categories
                  </span>
                  <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12] leading-snug">
                    Everything you need to start reselling.
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#FDE68A] text-[10px] font-bold uppercase tracking-wider text-[#0D0F12] whitespace-nowrap shrink-0">
                  Every Plan
                </span>
              </div>

              <div className="space-y-3.5">
                {starterCategories.map((category) => (
                  <div
                    key={category.id}
                    className="rounded-[18px] bg-white border border-[#FDE68A]/90 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-[12px] bg-[#FEF3C7] text-[#0D0F12] flex items-center justify-center shrink-0">
                        {renderCategoryIcon(category.id, 'w-5 h-5')}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-heading text-base font-extrabold text-[#0D0F12]">
                            {category.name}
                          </h4>
                        </div>
                        <p className="text-xs text-[#525866] leading-relaxed">{category.summary}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F3F4F6] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#525866] truncate">
                        {category.examples}
                      </span>
                      <Link
                        to={getCategoryHref(category)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D0F12] hover:underline whitespace-nowrap shrink-0"
                      >
                        <span>Explore</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] bg-white/80 border border-[#FDE68A]/80 px-4 py-3 text-xs text-[#525866]">
              Both Starter categories are also automatically included when you upgrade to Pro.
            </div>
          </div>

          {/* PRO PANEL — White card with subtle signature yellow highlights */}
          <div className="lg:col-span-7 rounded-[24px] bg-white border-2 border-[#FDE047] p-6 sm:p-8 shadow-[0_14px_34px_-16px_rgba(13,15,18,0.12)] flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-[#E5E5E0]">
                <div className="space-y-1">
                  <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-[#0D0F12] bg-[#FDE047] px-2.5 py-0.5 rounded-full">
                    Pro Plan · {allActiveProCategories.length} Active Categories
                  </span>
                  <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12] leading-snug pt-1">
                    More categories. More opportunities.
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#525866]">
                  Includes Starter + {activeProOnlyCategories.length} Pro categories
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {allActiveProCategories.map((category) => {
                  const isProExclusive = category.accessTier === 'Pro Only';
                  return (
                    <div
                      key={category.id}
                      className={`rounded-[16px] p-4 border flex flex-col justify-between gap-3 ${
                        isProExclusive
                          ? 'bg-[#FEFCE8]/70 border-[#FDE047]/80'
                          : 'bg-[#F8F8F6] border-[#E5E5E0]'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                              isProExclusive
                                ? 'bg-[#FDE047] text-[#0D0F12]'
                                : 'bg-white border border-[#E5E5E0] text-[#0D0F12]'
                            }`}
                          >
                            {renderCategoryIcon(category.id, 'w-4 h-4')}
                          </div>
                          <span
                            className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap ${
                              isProExclusive
                                ? 'bg-[#0D0F12] text-[#FDE047]'
                                : 'bg-white border border-[#E5E5E0] text-[#525866]'
                            }`}
                          >
                            {isProExclusive ? 'Pro' : 'Included'}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-heading text-sm font-extrabold text-[#0D0F12]">
                            {category.name}
                          </h4>
                          <p className="text-[11px] text-[#525866] leading-relaxed">
                            {category.summary}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E5E5E0]/70 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-[#525866] truncate">
                          {category.code}
                        </span>
                        <Link
                          to={getCategoryHref(category)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D0F12] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>{CATEGORY_ROUTE_MAP[category.id] ? 'Details' : 'Browse'}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5E5E0]">
              <p className="text-xs text-[#525866]">
                Pro also unlocks the Smart Profit Engine and expanded pricing tools.
              </p>
              <Link
                to="/pricing"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D0F12] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Compare Plans</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Acceptable-use safeguard */}
        <div className="rounded-[18px] bg-[#F8F8F6] border border-[#E5E5E0] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <ShieldCheck
              className="w-5 h-5 text-[#0D0F12] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <p className="text-xs text-[#525866] leading-relaxed">
              <strong className="text-[#0D0F12]">Authorised Products Only:</strong> Proxy, email,
              virtual number, gaming, eSIM, and gift card listings are curated strictly from
              legitimate commercial providers for lawful customer and business use.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#525866] whitespace-nowrap shrink-0">
            Compliance Standard
          </span>
        </div>
      </div>
    </section>
  );
}
