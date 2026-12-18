import React, { useMemo, useState } from 'react';
import { Lock, Monitor, Search, ShieldCheck, ShoppingBag, Smartphone } from 'lucide-react';
import { DEMO_CATALOG_PRODUCTS } from '../../data/mockCatalog';
import { formatNairaCurrency } from '../../data/pricing';
import {
  getEffectiveProductSellingPrice,
  isProductEligibleForPlan,
  STORE_TYPOGRAPHY_OPTIONS,
  type StoreDraftState,
  type StorePaletteId,
  type StoreThemeMode,
} from '../../lib/storeWizard';

interface PaletteThemeClasses {
  surface: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  accentBg: string;
  accentText: string;
  chipActive: string;
  chipIdle: string;
  headerBg: string;
  headerText: string;
  headerMuted: string;
}

const PALETTE_CLASS_MAP: Record<StorePaletteId, Record<StoreThemeMode, PaletteThemeClasses>> = {
  'amber-noir': {
    light: {
      surface: 'bg-[#F8F8F6]',
      card: 'bg-white',
      text: 'text-[#0D0F12]',
      muted: 'text-[#525866]',
      border: 'border-[#E5E5E0]',
      accentBg: 'bg-[#FDE047] hover:bg-[#FACC15]',
      accentText: 'text-[#0D0F12]',
      chipActive: 'bg-[#0D0F12] text-white border-[#0D0F12]',
      chipIdle: 'bg-white text-[#525866] border-[#E5E5E0] hover:text-[#0D0F12]',
      headerBg: 'bg-[#0D0F12]',
      headerText: 'text-white',
      headerMuted: 'text-[#A1A7B3]',
    },
    dark: {
      surface: 'bg-[#0D0F12]',
      card: 'bg-[#171A21]',
      text: 'text-[#F9FAFB]',
      muted: 'text-[#9CA3AF]',
      border: 'border-[#262B35]',
      accentBg: 'bg-[#FDE047] hover:bg-[#FACC15]',
      accentText: 'text-[#0D0F12]',
      chipActive: 'bg-[#FDE047] text-[#0D0F12] border-[#FDE047]',
      chipIdle: 'bg-[#171A21] text-[#9CA3AF] border-[#262B35] hover:text-white',
      headerBg: 'bg-[#050608]',
      headerText: 'text-white',
      headerMuted: 'text-[#9CA3AF]',
    },
  },
  'emerald-mint': {
    light: {
      surface: 'bg-[#F4FAF7]',
      card: 'bg-white',
      text: 'text-[#0B1F17]',
      muted: 'text-[#476357]',
      border: 'border-[#D5EBE1]',
      accentBg: 'bg-[#10B981] hover:bg-[#059669]',
      accentText: 'text-white',
      chipActive: 'bg-[#065F46] text-white border-[#065F46]',
      chipIdle: 'bg-white text-[#476357] border-[#D5EBE1] hover:text-[#0B1F17]',
      headerBg: 'bg-[#064E3B]',
      headerText: 'text-white',
      headerMuted: 'text-[#A7F3D0]',
    },
    dark: {
      surface: 'bg-[#071712]',
      card: 'bg-[#0E241C]',
      text: 'text-[#ECFDF5]',
      muted: 'text-[#9CAFA6]',
      border: 'border-[#1B3D30]',
      accentBg: 'bg-[#10B981] hover:bg-[#059669]',
      accentText: 'text-[#071712]',
      chipActive: 'bg-[#10B981] text-[#071712] border-[#10B981]',
      chipIdle: 'bg-[#0E241C] text-[#9CAFA6] border-[#1B3D30] hover:text-white',
      headerBg: 'bg-[#04100C]',
      headerText: 'text-[#ECFDF5]',
      headerMuted: 'text-[#6EE7B7]',
    },
  },
  'cobalt-slate': {
    light: {
      surface: 'bg-[#F4F7FB]',
      card: 'bg-white',
      text: 'text-[#0F172A]',
      muted: 'text-[#475569]',
      border: 'border-[#DCE5F2]',
      accentBg: 'bg-[#2563EB] hover:bg-[#1D4ED8]',
      accentText: 'text-white',
      chipActive: 'bg-[#0F172A] text-white border-[#0F172A]',
      chipIdle: 'bg-white text-[#475569] border-[#DCE5F2] hover:text-[#0F172A]',
      headerBg: 'bg-[#0F172A]',
      headerText: 'text-white',
      headerMuted: 'text-[#94A3B8]',
    },
    dark: {
      surface: 'bg-[#0B1120]',
      card: 'bg-[#131C31]',
      text: 'text-[#F8FAFC]',
      muted: 'text-[#94A3B8]',
      border: 'border-[#23304C]',
      accentBg: 'bg-[#3B82F6] hover:bg-[#2563EB]',
      accentText: 'text-white',
      chipActive: 'bg-[#3B82F6] text-white border-[#3B82F6]',
      chipIdle: 'bg-[#131C31] text-[#94A3B8] border-[#23304C] hover:text-white',
      headerBg: 'bg-[#060A14]',
      headerText: 'text-white',
      headerMuted: 'text-[#94A3B8]',
    },
  },
  'terracotta-ivory': {
    light: {
      surface: 'bg-[#FAF7F4]',
      card: 'bg-white',
      text: 'text-[#1C1410]',
      muted: 'text-[#665348]',
      border: 'border-[#E9DDD5]',
      accentBg: 'bg-[#C2410C] hover:bg-[#9A3412]',
      accentText: 'text-white',
      chipActive: 'bg-[#1C1410] text-white border-[#1C1410]',
      chipIdle: 'bg-white text-[#665348] border-[#E9DDD5] hover:text-[#1C1410]',
      headerBg: 'bg-[#291B15]',
      headerText: 'text-[#FAF7F4]',
      headerMuted: 'text-[#D6C3B8]',
    },
    dark: {
      surface: 'bg-[#171210]',
      card: 'bg-[#221B17]',
      text: 'text-[#FAF7F4]',
      muted: 'text-[#BBA89E]',
      border: 'border-[#352A24]',
      accentBg: 'bg-[#EA580C] hover:bg-[#C2410C]',
      accentText: 'text-white',
      chipActive: 'bg-[#EA580C] text-white border-[#EA580C]',
      chipIdle: 'bg-[#221B17] text-[#BBA89E] border-[#352A24] hover:text-white',
      headerBg: 'bg-[#0F0B0A]',
      headerText: 'text-[#FAF7F4]',
      headerMuted: 'text-[#BBA89E]',
    },
  },
  monochrome: {
    light: {
      surface: 'bg-[#F6F6F7]',
      card: 'bg-white',
      text: 'text-[#111113]',
      muted: 'text-[#52525B]',
      border: 'border-[#E4E4E7]',
      accentBg: 'bg-[#18181B] hover:bg-[#27272A]',
      accentText: 'text-white',
      chipActive: 'bg-[#18181B] text-white border-[#18181B]',
      chipIdle: 'bg-white text-[#52525B] border-[#E4E4E7] hover:text-[#111113]',
      headerBg: 'bg-[#111113]',
      headerText: 'text-white',
      headerMuted: 'text-[#A1A1AA]',
    },
    dark: {
      surface: 'bg-[#09090B]',
      card: 'bg-[#141417]',
      text: 'text-[#FAFAFA]',
      muted: 'text-[#A1A1AA]',
      border: 'border-[#27272A]',
      accentBg: 'bg-[#FAFAFA] hover:bg-[#E4E4E7]',
      accentText: 'text-[#09090B]',
      chipActive: 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]',
      chipIdle: 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-white',
      headerBg: 'bg-black',
      headerText: 'text-white',
      headerMuted: 'text-[#A1A1AA]',
    },
  },
};

export interface StorefrontLivePreviewProps {
  draft: StoreDraftState;
  previewMode?: 'desktop' | 'mobile';
  onChangePreviewMode?: (mode: 'desktop' | 'mobile') => void;
  compact?: boolean;
}

export function StorefrontLivePreview({
  draft,
  previewMode = 'desktop',
  onChangePreviewMode,
  compact = false,
}: StorefrontLivePreviewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewCartNotice, setPreviewCartNotice] = useState<string | null>(null);

  const theme = PALETTE_CLASS_MAP[draft.paletteId]?.[draft.themeMode] ?? PALETTE_CLASS_MAP['amber-noir'].light;
  const typography =
    STORE_TYPOGRAPHY_OPTIONS.find((opt) => opt.id === draft.typographyStyle) ??
    STORE_TYPOGRAPHY_OPTIONS[2];

  const displayName = draft.storeName.trim() || 'Your Store Name';
  const displaySlug = draft.storeSlug.trim() || 'your-store';
  const displayDescription =
    draft.description.trim() ||
    'Trusted digital products, instant automated delivery, and transparent local pricing.';

  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HH';

  const selectedProducts = useMemo(() => {
    const selectedSet = new Set(draft.selectedProductIds);
    return DEMO_CATALOG_PRODUCTS.filter(
      (product) =>
        selectedSet.has(product.id) && isProductEligibleForPlan(product.accessTier, draft.intendedPlanId),
    );
  }, [draft.selectedProductIds, draft.intendedPlanId]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(selectedProducts.map((item) => item.category)));
    return ['All', ...unique];
  }, [selectedProducts]);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return selectedProducts.filter((product) => {
      const catMatch = selectedCategory === 'All' || product.category === selectedCategory;
      const queryMatch =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.deliveryType.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [selectedProducts, selectedCategory, searchQuery]);

  const displayedProducts = compact ? visibleProducts.slice(0, 4) : visibleProducts;

  return (
    <div className="space-y-3">
      {/* Device Switcher Header when interactive */}
      {onChangePreviewMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525866]">
            <Lock className="w-3.5 h-3.5 text-[#0D0F12]" aria-hidden="true" />
            <span>Private Draft · Not Published</span>
          </div>
          <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#E5E5E0]">
            <button
              type="button"
              onClick={() => onChangePreviewMode('desktop')}
              className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                previewMode === 'desktop'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:text-[#0D0F12]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePreviewMode('mobile')}
              className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                previewMode === 'mobile'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:text-[#0D0F12]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mobile</span>
            </button>
          </div>
        </div>
      )}

      {/* Storefront Browser Frame */}
      <div
        className={`mx-auto transition-all duration-200 rounded-[20px] border overflow-hidden shadow-sm ${
          theme.border
        } ${theme.surface} ${previewMode === 'mobile' ? 'max-w-[375px]' : 'w-full'}`}
      >
        {/* Top Storefront Bar */}
        <div className={`${theme.headerBg} ${theme.headerText} px-4 py-3.5 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-[10px] ${theme.accentBg} ${theme.accentText} font-heading font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0`}
            >
              {draft.logoDataUrl ? (
                <img
                  src={draft.logoDataUrl}
                  alt={`${displayName} logo`}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <p className={`text-sm truncate ${typography.headingClass}`}>{displayName}</p>
              <p className={`text-[11px] font-mono truncate ${theme.headerMuted}`}>
                {displaySlug}.hustlehub.app
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/10 text-white shrink-0">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Draft</span>
          </span>
        </div>

        {/* Private Preview Status Banner */}
        <div className="px-4 py-2 bg-[#FEFCE8] border-b border-[#FDE047] text-[11px] text-[#0D0F12] flex items-center justify-between gap-2">
          <span className="font-medium">
            Private Draft Preview — Store is not published and live customer checkout is disabled.
          </span>
        </div>

        {/* Store Hero */}
        <div className={`p-5 ${theme.card} border-b ${theme.border} space-y-2.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${theme.accentBg} ${theme.accentText}`}
            >
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>Verified Digital Storefront</span>
            </span>
            <span className={`text-[11px] font-mono ${theme.muted}`}>
              {draft.intendedPlanId === 'pro' ? 'Pro Catalog' : 'Starter Catalog'}
            </span>
          </div>

          <h3 className={`text-xl ${theme.text} ${typography.headingClass}`}>{displayName}</h3>
          <p className={`text-xs sm:text-sm leading-relaxed ${theme.muted}`}>{displayDescription}</p>
        </div>

        {/* Search & Category Navigation (Full preview or when > 1 category) */}
        {!compact && (
          <div className={`px-4 pt-4 pb-2 space-y-3 border-b ${theme.border}`}>
            <div className="relative">
              <Search
                className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products in this storefront preview..."
                aria-label="Search preview storefront products"
                className={`w-full pl-8 pr-3 py-2 text-xs rounded-[10px] border ${theme.border} ${theme.card} ${theme.text} focus:outline-none`}
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                      active ? theme.chipActive : theme.chipIdle
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Products Grid */}
        <div className="p-4 space-y-3">
          {previewCartNotice && (
            <div className="rounded-[10px] bg-[#FEFCE8] border border-[#FDE047] px-3 py-2 text-xs text-[#0D0F12]">
              {previewCartNotice}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
              Selected Store Products ({selectedProducts.length})
            </p>
            {compact && selectedProducts.length > displayedProducts.length && (
              <span className={`text-[11px] ${theme.muted}`}>
                +{selectedProducts.length - displayedProducts.length} more
              </span>
            )}
          </div>

          {displayedProducts.length === 0 ? (
            <div className={`rounded-[14px] border ${theme.border} ${theme.card} p-5 text-center space-y-1.5`}>
              <ShoppingBag className={`w-5 h-5 mx-auto ${theme.muted}`} aria-hidden="true" />
              <p className={`text-xs font-semibold ${theme.text}`}>
                {selectedProducts.length === 0
                  ? 'No products selected yet'
                  : 'No products match your filter'}
              </p>
              <p className={`text-[11px] ${theme.muted}`}>
                {selectedProducts.length === 0
                  ? 'Choose eligible products in Step 4 to populate your storefront.'
                  : 'Try another category or clear your search query.'}
              </p>
            </div>
          ) : (
            <div
              className={`grid gap-3 ${
                previewMode === 'mobile' || compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {displayedProducts.map((product) => {
                const pricing = getEffectiveProductSellingPrice(product, draft);
                return (
                  <div
                    key={product.id}
                    className={`rounded-[14px] border p-3.5 flex flex-col justify-between space-y-3 ${theme.card} ${theme.border}`}
                  >
                    <div className="space-y-1">
                      <p className={`text-[10px] font-semibold uppercase tracking-wide ${theme.muted}`}>
                        {product.category}
                      </p>
                      <p className={`text-xs font-bold leading-snug ${theme.text}`}>{product.title}</p>
                      {!compact && (
                        <p className={`text-[11px] leading-relaxed ${theme.muted}`}>
                          {product.deliveryType} · {product.licenseType}
                        </p>
                      )}
                    </div>
                    <div className={`flex items-center justify-between gap-2 pt-2.5 border-t ${theme.border}`}>
                      <div>
                        <p className={`text-[10px] ${theme.muted}`}>Customer Price</p>
                        <p className={`font-mono text-xs font-extrabold tabular-nums ${theme.text}`}>
                          {formatNairaCurrency(pricing.customerSellingPriceNaira)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewCartNotice(
                            `Preview only: "${product.title}" (${formatNairaCurrency(
                              pricing.customerSellingPriceNaira,
                            )}) — checkout activates after subscription payment.`,
                          )
                        }
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${theme.accentBg} ${theme.accentText}`}
                      >
                        Buy (Preview)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Storefront Footer */}
        <div
          className={`px-4 py-3 ${theme.card} border-t ${theme.border} text-[11px] ${theme.muted} flex flex-wrap items-center justify-between gap-2`}
        >
          <span>{draft.contactEmail || 'support@yourstore.hustlehub.app'}</span>
          <span>Powered by HUSTLE HUB · Draft Mode</span>
        </div>
      </div>
    </div>
  );
}
